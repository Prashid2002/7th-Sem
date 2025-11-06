import time
import uuid
from fastapi import FastAPI, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# --- FastAPI App Initialization ---
app = FastAPI(
    title="RepoAnalyst API",
    description="API for ingesting and chatting with GitHub repositories.",
    version="0.1.0",
)

# --- CORS Middleware ---
# This is ESSENTIAL for your HTML/JS front-end to talk to this API.
# It allows requests from "http://localhost:5500", "null" (file://), etc.
origins = [
    "http://localhost:3000",
    "http://localhost:5500",
    "http://127.0.0.1:5500",
    "null", 
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Pydantic Models (for Request/Response Data) ---
class RepoRequest(BaseModel):
    repo_url: str = Field(..., example="https://github.com/pallets/flask")

class IngestResponse(BaseModel):
    repo_id: str
    status: str
    message: str

# --- Background Ingestion Task (Simulated) ---

def ingest_repo_task(repo_id: str, repo_url: str):
    """
    This is the slow, heavy-lifting task that runs in the background.
    Here, we simulate it with time.sleep().
    
    In the *real* version, this is where you'd put all the LangChain logic:
    1. GitPython: Clone the repo
    2. LangChain: Load the files (GitLoader or GenericLoader)
    3. LangChain: Split the code (RecursiveCharacterTextSplitter.from_language)
    4. LangChain: Create embeddings (OllamaEmbeddings)
    5. LangChain: Store in vector DB (Chroma.from_documents)
    """
    print(f"--- Background Task Started: Ingesting {repo_url} (ID: {repo_id}) ---")
    
    # Simulate a 15-second ingestion process
    time.sleep(15) 
    
    print(f"--- Background Task Finished: Ingesting {repo_id} ---")
    # In a real app, you'd update a database here to mark status as "ready"

# --- API Endpoints ---

@app.get("/")
def get_root():
    return {"status": "API is running"}

@app.post("/api/v1/ingest", response_model=IngestResponse)
async def ingest_repo(
    request: RepoRequest, 
    background_tasks: BackgroundTasks
):
    """
    This endpoint instantly receives the repo URL, generates a unique ID,
    and schedules the slow ingestion task to run in the background.
    """
    print(f"Received ingestion request for: {request.repo_url}")

    # 1. Generate a unique ID for this repo ingestion
    repo_id = f"repo-{uuid.uuid4().hex[:8]}"

    # 2. Add the SLOW task to the background queue
    #    This function call returns IMMEDIATELY.
    background_tasks.add_task(
        ingest_repo_task, 
        repo_id, 
        request.repo_url
    )

    # 3. Return an immediate response to the front-end
    return IngestResponse(
        repo_id=repo_id,
        status="ingesting",
        message="Repository ingestion has started."
    )

# The /chat endpoint will go here later