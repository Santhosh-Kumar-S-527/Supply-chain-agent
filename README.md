# Integrated Supply Chain Agent

## Overview

The **Integrated Supply Chain Agent** is an advanced, AI-powered pipeline designed to automate and optimize the end-to-end supply chain process. By leveraging multi-agent orchestration, the system seamlessly transitions from inventory management to supplier sourcing, and finally to compliance and fulfillment negotiation.

It is built with a **Python/FastAPI** backend leveraging AI frameworks like LangChain and LangGraph, and a modern **React (Vite + TailwindCSS)** frontend.

### The Agentic Workflow

The system is composed of three primary agents working in a cohesive pipeline:

1. **Agent 1: Inventory Management Agent**
   - Monitors current inventory and historical sales.
   - Identifies products that need replenishments based on dynamic thresholds.
   - Outputs a structured list of items that need restocking.

2. **Agent 2: Supplier Sourcing Manager**
   - Takes the output from Agent 1 and categorizes the needed items.
   - Contacts relevant suppliers (Outbound phase) for each category.
   - Fetches and aggregates quotes from suppliers (Inbound phase).
   - Evaluates and ranks the quotes to find the best deals.

3. **Agent 3: Compliance & Fulfillment Agent**
   - Takes the top-ranked quotes and initiates negotiations.
   - Ensures suppliers meet custom user-defined compliance policies (e.g., maximum advance payment, minimum return windows, and liability sharing).
   - Finalizes the sourcing process safely and efficiently.

---

## Architecture

- **Backend / AI Engine**: Python, FastAPI, LangGraph, LangChain, OpenAI, Groq, PyMongo.
- **Frontend**: React 19, Vite, TailwindCSS v4, Lucide React.
- **Database**: MongoDB (PyMongo) used for tracking sales and inventory states.

---

## Prerequisites

Before running the project, ensure you have the following installed:
- [Python 3.9+](https://www.python.org/)
- [Node.js (v18+) & npm](https://nodejs.org/)
- MongoDB (Local or Atlas)
- API Keys for the AI Models (e.g., OpenAI, Groq)

---

## Setup and Installation

### 1. Clone the repository
```bash
git clone https://github.com/MukilanMK/Supply-Chain-Agent.git
cd Supply-Chain-Agent
```

### 2. Set up the Environment Variables
Create a `.env` file in the root directory and add the necessary environment variables. You will likely need:
```env

GROQ_API_KEY=your_groq_api_key
MONGO_URI=your_mongodb_connection_string
```


### 3. Setup the Backend
Install the Python dependencies in the root directory. It is recommended to use a virtual environment.

```bash
# Create and activate a virtual environment
python -m venv venv
# On Windows:
venv\Scripts\activate
# On Mac/Linux:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### 4. Setup the Frontend
Navigate to the `frontend` directory and install the Node modules.

```bash
cd frontend
npm install
```

---

## Running the Application

The project offers two ways to run the AI pipeline: via the CLI tool or the Web Interface.

### Option A: Running the CLI Pipeline
If you want to run the full autonomous pipeline directly from your terminal:

```bash
# Ensure you are in the project root and your virtual environment is active
python main.py
```
*Follow the interactive prompts in the terminal to configure your company details and compliance policies.*

### Option B: Running the Web Application

To use the interactive web UI, you need to start both the FastAPI backend server and the React frontend development server.

**1. Start the Backend API:**
Open a terminal, activate your virtual environment, and run:
```bash
cd API
uvicorn main:app --reload --port 8000
```
*The API will be available at `http://localhost:8000`*

**2. Start the Frontend:**
Open a new terminal and run:
```bash
cd frontend
npm run dev
```
*The React app will be available at `http://localhost:5173` (or the port specified by Vite).*

Navigate to the frontend URL in your browser to interact with the Supply Chain Agent dashboard.

---

## Project Structure

```
├── API/                 # FastAPI backend entry point
├── agents/              # The core AI Agent logic
│   ├── inventory_management/
│   ├── supplier_sourcing/
│   └── compliance_fulfillment/
├── frontend/            # React + Vite frontend application
├── services/            # Supporting services and integrations
├── shared/              # Shared utilities (e.g., Database connections)
├── main.py              # CLI entry point for the pipeline
└── requirements.txt     # Python dependencies
```
