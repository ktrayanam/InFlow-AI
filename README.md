# InfoFlow AI: Intelligent Internal Knowledge Hub

InfoFlow AI is a RAG (Retrieval-Augmented Generation) based conversational AI designed to streamline access to internal company information. It ingests various document formats (PDF, DOCX, XLSX, CSV, TXT) and provides precise, cited answers using LLMs.

## 🚀 Features

- **Multi-Format Ingestion**: Supports PDF, Word, Excel, and CSV files.
- **Semantic Search**: Uses vector embeddings to find relevant context even without exact keyword matches.
- **Category Filtering**: Ability to scope searches to specific departments (HR, IT, Finance).
- **Source Attribution**: Every answer cites the specific document it was derived from.

## 🛠️ Tech Stack

- **Frontend**: React.js, Vite, Tailwind CSS
- **Backend**: FastAPI (Python), Ollama (Llama 3)
- **Database**: MongoDB (Vector Storage)
- **Libraries**: NumPy, Pandas, PyPDF, Docx

## 📋 Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Recommended)
- [Ollama](https://ollama.ai/) (If running locally)
- Python 3.10+ and Node.js 18+

## ⚙️ Setup Instructions

### Option 1: Using Docker (Recommended)

1. Clone the repository:
   ```bash
   git clone <your-repo-url>
   cd INFOFLOW-AI
   ```

