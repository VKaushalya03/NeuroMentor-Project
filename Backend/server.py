from fastapi import FastAPI
from pydantic import BaseModel
from transformers import AutoTokenizer, AutoModelForSequenceClassification
import torch
import torch.nn.functional as F
from pymongo import MongoClient
import os
import re
import json
import google.generativeai as genai

# --- CONFIGURATION ---
MODEL_PATH = r"C:\Users\vishw\Downloads\edlre_final_model"
MONGO_URI = "mongodb+srv://vishwakaushalya2003:vishwa2003@cluster0.xfi4t.mongodb.net/?appName=Cluster0"
GENAI_API_KEY = "AIzaSyDMssHirKcVCjiIEPwh2hGA3IwPiygosXc" 
genai.configure(api_key=GENAI_API_KEY)

app = FastAPI()

# --- GLOBAL VARIABLES ---
model = None
tokenizer = None
db_connected = False
logs_collection = None
intervention_db = {}
labels = {0: 'Syntax Error', 1: 'Semantic Error', 2: 'Logical Error', 3: 'No Error'}

# --- 🧠 GENAI FUNCTION (Returns FULL Tutorial Object) ---
def ask_llm_for_intervention(code_snippet, error_class):
    print("🤖 Connecting to Gemini...")
    valid_model_name = None
    try:
        # Dynamic Model Search
        for m in genai.list_models():
            if 'generateContent' in m.supported_generation_methods:
                valid_model_name = m.name
                break 
    except: pass

    if not valid_model_name: return None # Fail

    try:
        # Prompt asking for the EXACT JSON structure
        prompt = f"""
        You are a C Tutor. Code has '{error_class}'.
        CODE: {code_snippet}
        
        Return a JSON object with these keys (NO markdown):
        {{
            "level_1": "Vague hint",
            "level_2": "Specific explanation",
            "level_3": "Fix instruction",
            "title": "Short Title (e.g. Memory Leak)",
            "concept": "Explanation of the concept...",
            "fix": "Direct fix instruction...",
            "bad": "Small code snippet showing error",
            "good": "Small code snippet showing fix"
        }}
        """
        model_gen = genai.GenerativeModel(valid_model_name)
        response = model_gen.generate_content(prompt)
        text = response.text.replace("```json", "").replace("```", "").strip()
        print("   ✅ GenAI Success!")
        return json.loads(text)
    except:
        return None

@app.on_event("startup")
async def startup_event():
    global model, tokenizer, db_connected, logs_collection, intervention_db
    print("🚀 SERVER STARTING...")

    # 1. LOAD INTERVENTIONS (The Master DB)
    try:
        if os.path.exists("interventions.json"):
            with open("interventions.json", "r") as f:
                intervention_db = json.load(f)
                print("1️⃣  Interventions: ✅ SUCCESS!")
        else:
            intervention_db = {}
            print("1️⃣  Interventions: ⚠️ MISSING")
    except: intervention_db = {}

    # 2. MONGODB
    try:
        client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=2000)
        db = client["neuromentor_db"]
        logs_collection = db["intervention_logs"]
        db_connected = True
        print("2️⃣  MongoDB:       ✅ SUCCESS!")
    except: db_connected = False

    # 3. AI MODEL
    try:
        tokenizer = AutoTokenizer.from_pretrained(MODEL_PATH)
        full_model = AutoModelForSequenceClassification.from_pretrained(MODEL_PATH)
        model = torch.quantization.quantize_dynamic(full_model, {torch.nn.Linear}, dtype=torch.qint8)
        print("3️⃣  AI Model:      ✅ SUCCESS!")
    except: model = None

class CodeRequest(BaseModel):
    code: str
    user_id: str = "novice_001"

# --- RULE ENGINE ---
def analyze_code_snapshot(code_snippet):
    if re.search(r'(?<!\.)\b\d+\s*/\s*\d+\b(?!\.)', code_snippet): return "Logical Error", "integer_division_trap"
    if re.search(r'if\s*\(\s*\w+\s*=(?!=)\s*[\w\d]+\s*\)', code_snippet): return "Logical Error", "assignment_in_condition"
    if re.search(r'==\s*"', code_snippet): return "Logical Error", "string_equality_error"
    if re.search(r'if\s*\(.*\)\s*;', code_snippet): return "Logical Error", "if_semicolon_trap"
    if re.search(r'scanf\s*\(\s*"%d"\s*,\s*[a-zA-Z0-9_]+\s*\)', code_snippet): return "Syntax Error", "scanf_missing_ampersand"
    if "malloc" in code_snippet and "free" not in code_snippet: return "Semantic Error", "memory_leak"
    if "NULL" in code_snippet and re.search(r'\*\w+\s*=', code_snippet): return "Semantic Error", "null_pointer_dereference"
    if re.search(r'if\s*\(.*(==|!=|<=|>=|<|>).*\)', code_snippet): return "No Error", "correct_code"
    if ("printf" in code_snippet) and "#include <stdio.h>" not in code_snippet: return "Syntax Error", "missing_stdio"
    return None, None

@app.post("/predict")
async def predict_error(request: CodeRequest):
    code = request.code
    user_id = request.user_id
    
    # 1. Rules
    label, tag = analyze_code_snapshot(code)
    source = "Syllabus Rule Engine"
    confidence = 100.0

    # 2. AI Model
    if not label:
        if model:
            try:
                inputs = tokenizer(code, return_tensors="pt", truncation=True, max_length=512)
                with torch.no_grad(): outputs = model(**inputs)
                probs = F.softmax(outputs.logits, dim=-1)
                conf, pred_class = torch.max(probs, dim=-1)
                label = labels[pred_class.item()]
                confidence = conf.item() * 100
                source = "NeuroMentor AI"
                tag = "general_error" if label != "No Error" else "correct_code"
            except: label, tag = "No Error", "correct_code"
        else: label, tag = "No Error", "correct_code"

    # 3. GET TUTORIAL CONTENT
    full_data = None
    level = 1

    # Get User Level History
    if db_connected:
        try:
            prev = logs_collection.count_documents({"user_id": user_id, "error": label})
            level = min(prev + 1, 3)
        except: level = 1
    level_key = f"level_{level}"

    # A. Check Local DB
    if tag in intervention_db and tag != "general_error":
        full_data = intervention_db[tag]
    
    # B. Ask GenAI (if local failed or general error)
    elif label != "No Error":
        full_data = ask_llm_for_intervention(code, label)
        source = "NeuroMentor AI"
    
    # C. Fallback
    if not full_data:
        full_data = {
            "level_1": "Hint: Check logic.", "level_2": "Error detected.", "level_3": "Fix syntax.",
            "title": "Unknown Error", "concept": "Check logic.", "fix": "Debug.", "bad": "", "good": ""
        }

    # Extract the specific hint for the top card
    recommendation = full_data.get(level_key, full_data.get("level_1"))

    # Logging
    if db_connected:
        try: logs_collection.insert_one({"user_id": user_id, "code": code[:100], "error": label, "tag": tag, "source": source, "recommendation": recommendation})
        except: pass

    print(f"📝 {label} | Tag: {tag}")

    # SEND EVERYTHING TO FRONTEND
    return {
        "error_type": label, 
        "confidence": f"{confidence:.2f}%", 
        "source": source,
        "recommendation": recommendation, # Top Card Text
        "tutorial": full_data             # Bottom Card Object
    }