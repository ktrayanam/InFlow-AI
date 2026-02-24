import os
import ollama
from dotenv import load_dotenv
import numpy as np
from db import collection, logs_collection
from models import get_embedding
from datetime import datetime
import re

load_dotenv()

ROLE_ACCESS = {
    "HR": ["HR", "GENERAL"],
    "IT": ["IT", "GENERAL"],
    "FINANCE": ["FINANCE", "HOLIDAYS"],
    "OPERATIONS": ["OPERATIONS"],
    "TRAINING": ["TRAINING"],
    "ADMIN": ["HR", "IT", "FINANCE", "HOLIDAYS", "OPERATIONS", "GENERAL", "TRAINING"]
}

def cosine_similarity(a, b):
    a = np.array(a)
    b = np.array(b)
    if np.linalg.norm(a) == 0 or np.linalg.norm(b) == 0:
        return 0
    return np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b))


def retrieve(query, category=None, role="ADMIN", top_k=5):
    query_embedding = get_embedding(query)
    allowed_categories = ROLE_ACCESS.get(role, [])

    # 1. Access Control (Step 3 logic)
    if category:
        category = category.upper()
        if category not in allowed_categories:
            return []
        query_filter = {"category": category}
    else:
        query_filter = {"category": {"$in": allowed_categories}}

    docs = list(collection.find(query_filter))
    if not docs:
        return []

    # Prepare keywords from query for exact matching
    query_words = set(re.findall(r'\w+', query.lower()))

    scored = []
    for doc in docs:
        # A. Semantic Score (Cosine Similarity)
        semantic_score = cosine_similarity(query_embedding, doc["embedding"])
        
        # B. Keyword Score (Exact Matching)
        # Check how many query words appear exactly in the document text
        doc_text_lower = doc["text"].lower()
        matched_words = sum(1 for word in query_words if word in doc_text_lower)
        keyword_boost = matched_words * 0.1  # Add 0.1 for every exact match
        
        # C. Combined Score
        total_score = semantic_score + keyword_boost
        
        date = doc.get("upload_date", datetime(2000, 1, 1))
        scored.append((total_score, date, doc))

    # 2. Sort by the new Combined Score and Date
    scored.sort(key=lambda x: (x[0], x[1]), reverse=True)

    return [doc for _, _, doc in scored[:top_k]]


def generate_answer(query, category=None, role="ADMIN"):
    if category:
        category = category.upper()

    context_docs = retrieve(query, category=category, role=role)
    
    # 1. Define sources early to avoid NameError
    sources = ", ".join(set([doc["source"] for doc in context_docs])) if context_docs else "No information found"

    # 2. Build context string with dates for the LLM
    context_text = "\n---\n".join(
        [
            f"SOURCE: {doc['source']} | DATE: {doc.get('upload_date', 'N/A')}\nCONTENT: {doc['text']}"
            for doc in context_docs
        ]
    )

    prompt = f"""
You are the InfoFlow AI Hub. 

STRICT RULES:
1. Answer using ONLY the context provided.
2. If the context contains conflicting information, prioritize the information with the LATEST DATE.
3. Use bullet points ("*") on new lines.
4. No intro/outro.

Context:
{context_text}

Question:
{query}
"""

    response = ollama.chat(
        model="llama3",
        messages=[
            {
                "role": "system",
                "content": "Answer only using provided context in bullet points.",
            },
            {"role": "user", "content": prompt},
        ],
    )

    answer = response["message"]["content"]

    # 3. Logging (Variables are now properly defined)
    log_data = {
        "question": query,
        "category": category if category else "ALL",
        "answer": answer,
        "sources": sources,
        "timestamp": datetime.utcnow()
    }
    logs_collection.insert_one(log_data)

    return answer, sources