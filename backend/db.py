from pymongo import MongoClient
import os
from dotenv import load_dotenv

load_dotenv()

# Use environment variable for security, fallback to local for development
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/")
client = MongoClient(MONGO_URI)

# Database name
db = client["inflow"]

# Collections
collection = db["documents"]   # RAG data
logs_collection = db["logs"]    # Analytics/Metrics
users_collection = db["users"]  # Authentication