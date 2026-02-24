import os
from db import collection
from models import get_embedding
from pypdf import PdfReader
from docx import Document
import pandas as pd
from datetime import datetime

def read_txt(file_path):
    with open(file_path, "r", encoding="utf-8") as f:
        return f.read()

def read_pdf(file_path):
    reader = PdfReader(file_path)
    text = ""

    for page in reader.pages:
        content = page.extract_text()
        if content:
            text += content + "\n"

    return text


def read_docx(file_path):
    doc = Document(file_path)
    return "\n".join([p.text for p in doc.paragraphs])

def read_excel(file_path):
    df = pd.read_excel(file_path).head(5000)

    rows = []
    for _, row in df.iterrows():
        rows.append(" ".join([str(cell) for cell in row.values]))

    return "\n".join(rows)

def read_csv(file_path):
    df = pd.read_csv(file_path).head(5000)

    rows = []
    for _, row in df.iterrows():
        rows.append(" ".join([str(cell) for cell in row.values]))

    return "\n".join(rows)

CHUNK_SIZE = 1000  # Increase from 500 to 1000
CHUNK_OVERLAP = 200 # Add overlap so context isn't lost

def chunk_text(text):
    # Instead of just text[i:i+CHUNK_SIZE]
    # Split by double newlines first (paragraphs), then single newlines, then spaces
    # This keeps related steps (like IT instructions) together
    paragraphs = text.split("\n\n")
    chunks = []
    current_chunk = ""
    
    for p in paragraphs:
        if len(current_chunk) + len(p) < 1200: # Slightly larger chunks
            current_chunk += p + "\n\n"
        else:
            chunks.append(current_chunk.strip())
            current_chunk = p + "\n\n"
    if current_chunk.strip():
        chunks.append(current_chunk.strip())
    return chunks

# 1. Update ingest_text to accept 'category'
def ingest_text(text, source, category):
    chunks = chunk_text(text)

    docs = []
    for chunk in chunks:
        docs.append({
            "text": chunk,
            "embedding": get_embedding(chunk),
            "source": source,
            "category": category,
            "upload_date": datetime.utcnow()
        })

    if docs:
        collection.insert_many(docs)

# 2. Update ingest_file to accept 'category'
def ingest_file(file_path, category):
    ext = file_path.split(".")[-1].lower()

    if ext == "txt":
        text = read_txt(file_path)
    elif ext == "pdf":
        text = read_pdf(file_path)
    elif ext == "docx":
        text = read_docx(file_path)
    elif ext == "xlsx":
        text = read_excel(file_path)
    elif ext == "csv":
        text = read_csv(file_path)
    else:
        raise ValueError("Unsupported file type")

    source_name = os.path.basename(file_path)
    # 3. Pass category down to ingest_text
    ingest_text(text, source_name, category)


if __name__ == "__main__":
    # Example for manual testing
    sample_file = "../data/sample.txt"
    if os.path.exists(sample_file):
        text = read_txt(sample_file)
        ingest_text(text, "sample.txt", "General")
        print("Ingestion complete")