from transformers import AutoTokenizer, AutoModelForSequenceClassification
import torch
import torch.nn.functional as F

# --- CONFIGURATION ---
# UPDATE THIS PATH to where you extracted your zip file
model_path = r"C:\Users\vishw\Downloads\edlre_final_model" 

print(f"Loading model from: {model_path}...")

try:
    # Load the fine-tuned model and tokenizer
    tokenizer = AutoTokenizer.from_pretrained(model_path)
    model = AutoModelForSequenceClassification.from_pretrained(model_path)
    print("✅ Model loaded successfully!")
except Exception as e:
    print(f"❌ Error loading model: {e}")
    exit()

# Define the classes (Must match your training mapping)
labels = {0: 'Syntax Error', 1: 'Semantic Error', 2: 'Logical Error'}

def predict_error(code_snippet):
    # Prepare the input
    inputs = tokenizer(code_snippet, return_tensors="pt", truncation=True, max_length=512)
    
    # Get prediction
    with torch.no_grad():
        outputs = model(**inputs)
    
    # Get probabilities
    probs = F.softmax(outputs.logits, dim=-1)
    confidence, predicted_class = torch.max(probs, dim=-1)
    
    label = labels[predicted_class.item()]
    conf_score = confidence.item() * 100
    
    print("-" * 40)
    print(f"Code Snippet:\n{code_snippet[:100]}...") # Print first 100 chars
    print(f"\n🔴 Prediction: {label}") 
    print(f"📊 Confidence: {conf_score:.2f}%")
    return label

# --- STEP 3: TEST WITH "NOVICE" C ERRORS ---

# TEST CASE 1: Syntax Error (Missing semicolon - extremely common for novices)
code_syntax = """
#include <stdio.h>
int main() {
    int x = 10
    printf("Value is %d", x);
    return 0;
}
"""

# TEST CASE 2: Semantic Error (Division by Zero - Runtime crash)
code_semantic = """
#include <stdio.h>
int main() {
    int a = 10;
    int b = 0;
    int c = a / b; // runtime error
    printf("%d", c);
    return 0;
}
"""

# TEST CASE 3: Logical Error (Wrong formula - runs but gives wrong result)
code_logical = """
#include <stdio.h>
int main() {
    // Student wants to calculate average of 5 and 5, expecting 5.
    int a = 5;
    int b = 5;
    int avg = a + b / 2; // Logic error: behaves as 5 + (5/2) = 7
    printf("Average is %d", avg); 
    return 0;
}
"""

print("\n🔍 STARTING VALIDATION TESTS...\n")
predict_error(code_syntax)
predict_error(code_semantic)
predict_error(code_logical)