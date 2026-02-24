import os
import jwt
import shutil
from datetime import datetime, timedelta
from typing import Optional

from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from passlib.context import CryptContext

# Local imports
from db import collection, logs_collection, users_collection
from ingest import ingest_file
from rag import generate_answer

# --- SECURITY CONFIG ---
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
SECRET_KEY = "ANSc@2924" 
ALGORITHM = "HS256"
security = HTTPBearer()

app = FastAPI(title="InfoFlow AI")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- MODELS ---
class Query(BaseModel):
    question: str
    category: Optional[str] = None
    role: Optional[str] = "ADMIN"

class UserAuth(BaseModel):
    username: str
    password: str
    department: Optional[str] = "GENERAL" # Added department to registration

# --- AUTH DEPENDENCY ---
def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """Verifies JWT and returns user payload including department."""
    token = credentials.credentials
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# --- AUTH ENDPOINTS ---

@app.post("/register")
def register(user: UserAuth):
    if users_collection.find_one({"username": user.username}):
        raise HTTPException(status_code=400, detail="Username already exists")
    
    hashed_password = pwd_context.hash(user.password)
    users_collection.insert_one({
        "username": user.username, 
        "password": hashed_password,
        "department": user.department.upper(), # Store department in uppercase
        "created_at": datetime.utcnow()
    })
    return {"message": "User registered successfully"}

@app.post("/login")
def login(user: UserAuth):
    db_user = users_collection.find_one({"username": user.username})
    if db_user and pwd_context.verify(user.password, db_user["password"]):
        access_token_expires = datetime.utcnow() + timedelta(hours=24)
        # Include department in the JWT payload
        token = jwt.encode(
            {
                "sub": user.username, 
                "department": db_user.get("department", "GENERAL"),
                "exp": access_token_expires
            }, 
            SECRET_KEY, 
            algorithm=ALGORITHM
        )
        return {"token": token}
    raise HTTPException(status_code=401, detail="Invalid credentials")

# --- CHAT & RAG ENDPOINTS ---



@app.post("/chat")
def chat(query: Query, user: dict = Depends(get_current_user)):
    # Force search to only use the user's registered department
    # unless they are an ADMIN using a specific filter
    search_dept = query.category if query.role == "ADMIN" and query.category else user["department"]

    answer, source = generate_answer(query.question, search_dept, query.role)
    
    logs_collection.insert_one({
        "username": user["sub"],
        "question": query.question,
        "answer": answer,
        "category": search_dept,
        "timestamp": datetime.utcnow()
    })
    
    return {
        "question": query.question,
        "answer": answer,
        "source": source
    }

@app.post("/upload")
async def upload_file(
    file: UploadFile = File(...),
    category: str = Form(...),
    user: dict = Depends(get_current_user) # Protect upload
):
    upload_dir = "uploads"
    os.makedirs(upload_dir, exist_ok=True)
    file_path = os.path.join(upload_dir, file.filename)

    with open(file_path, "wb") as f:
        f.write(await file.read())

    mapped_category = category.upper()
    ingest_file(file_path, mapped_category)

    return {"message": f"Upload successful to {mapped_category}"}

# --- MANAGEMENT ---

@app.get("/documents")
def list_documents(user: dict = Depends(get_current_user)):
    # If the user is an ADMIN, show every single file in the system
    if user["department"] == "ADMIN":
        filter_query = {}
    else:
        filter_query = {"category": user["department"]}
        
    sources = collection.distinct("source", filter_query)
    return {"documents": sources}

# ... (keep get_metrics and top_questions endpoints)

@app.get("/metrics")
def get_metrics():
    total = logs_collection.count_documents({})
    # Success is defined as an answer that doesn't contain the "No info" fallback
    success = logs_collection.count_documents({
        "answer": {"$not": {"$regex": "No information found", "$options": "i"}}
    })
    failed = total - success
    accuracy = (success / total * 100) if total > 0 else 0

    return {
        "total_queries": total,
        "successful_answers": success,
        "failed_answers": failed,
        "accuracy_percent": round(accuracy, 2)
    }

@app.get("/top-questions")
def top_questions():
    pipeline = [
        {"$group": {"_id": "$question", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 5}
    ]
    results = list(logs_collection.aggregate(pipeline))
    return [{"question": r["_id"], "count": r["count"]} for r in results]

@app.get("/")
def home():
    return {"message": "InfoFlow AI running"}