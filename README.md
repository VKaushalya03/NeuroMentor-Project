# NeuroMentor

**A Hybrid AI-Powered VS Code Extension for C Programming Education**

---

## Project Overview

**NeuroMentor** is a hybrid AI-powered VS Code extension designed to help novice C programmers identify, understand, and fix errors in real-time. It combines three complementary detection layers into a unified intelligent tutoring system:

- **Layer 1: Static Rule Engine** – Regex-based pattern matching for syllabus-specific errors (100% accuracy on known issues like integer division, memory leaks, null pointer dereferences)
- **Layer 2: Fine-Tuned CodeBERT Model** – Deep semantic analysis for contextual understanding of code patterns and subtle logical errors
- **Layer 3: Google Gemini Fallback** – Generative AI for complex, unknown, or edge-case errors that rule-based and model-based approaches cannot handle

This multi-layered approach ensures fast, accurate feedback while maintaining educational value through progressive explanation of programming concepts.

---

## Key Features

✨ **Real-Time Error Detection**
- Automatically detects common C programming errors as you type (integer division, memory leaks, null pointer dereferences, buffer overflows, etc.)
- Minimal latency with intelligent caching and offline-first architecture

📚 **Micro-Tutorials in Sidebar**
- Side-by-side "Bad vs. Good" code examples directly in the VS Code sidebar
- Contextual explanations tied to each error instance
- Progressive difficulty: from syntax errors to semantic logic problems

🎥 **Video Integration**
- One-click YouTube search links for visual learning on specific error topics
- Helps learners reinforce concepts through multimedia education

🎯 **Single Source of Truth**
- All educational content is dynamically served from the backend (`interventions.json`)
- Update tutorials and error mappings without rebuilding the extension
- Enables A/B testing and personalized learning paths

⚡ **Offline & Online Modes**
- Rule engine and CodeBERT work offline for instant feedback
- Graceful fallback to Gemini API when advanced reasoning is needed

---

## Architecture

NeuroMentor operates as a **3-tier distributed system**:

```
┌─────────────────────────────────────────┐
│   VS Code Extension (TypeScript)        │
│   - Code Linting & Diagnostics          │
│   - Webview UI for Tutorials             │
│   - Real-time communication with Server  │
└──────────────┬──────────────────────────┘
               │ WebSocket/HTTP
               ↓
┌─────────────────────────────────────────┐
│   FastAPI Backend Server (Python)       │
│   - Rule Engine (Regex Patterns)        │
│   - CodeBERT Model Inference            │
│   - Gemini API Integration              │
│   - interventions.json Database         │
└──────────────┬──────────────────────────┘
               │ JSON Responses
               ↓
┌─────────────────────────────────────────┐
│   Model Training Pipeline               │
│   - CodeBERT Fine-tuning on C Code      │
│   - Model Export & Quantization         │
│   - Performance Evaluation              │
└─────────────────────────────────────────┘
```

**Data Flow:**
1. User writes/modifies C code in VS Code
2. Extension sends code snippet to FastAPI server
3. Server runs through 3 detection layers (Rule → CodeBERT → Gemini)
4. Server retrieves matching intervention from `interventions.json`
5. Server returns error type, severity, explanation, and code examples
6. Extension displays diagnostic marker and renders tutorial in sidebar webview

---

## Installation & Setup

### Prerequisites
- **Python** 3.10+ (for backend)
- **Node.js** 18+ (for extension)
- **VS Code** 1.80+
- **pip** and **npm** package managers
- **Google Gemini API Key** (for advanced error analysis)

### Backend Setup

1. **Navigate to the Backend directory:**
   ```bash
   cd Backend
   ```

2. **Create and activate a Python virtual environment:**
   ```bash
   # Windows
   .\.venv_win\Scripts\activate
   
   # macOS/Linux
   python3 -m venv venv
   source venv/bin/activate
   ```

3. **Install Python dependencies:**
   ```bash
   pip install -r requirements.txt
   ```
   
   **Dependencies installed:**
   | Package | Purpose |
   |---------|---------|
   | `fastapi` | Web framework for the REST API |
   | `uvicorn` | ASGI server for running FastAPI |
   | `torch` | PyTorch for deep learning inference |
   | `transformers` | Hugging Face library for CodeBERT model |
   | `scikit-learn` | ML utilities for preprocessing and evaluation |
   | `pandas` | Data manipulation and analysis |
   | `pymongo` | MongoDB driver for storing error patterns |
   | `google-generativeai` | Google Gemini API client for advanced reasoning |

4. **Configure environment variables:**
   Create a `.env` file in the `Backend` directory:
   ```
   GEMINI_API_KEY=your_google_api_key
   MODEL_PATH=./edlre_final_model
   MONGODB_URI=mongodb://localhost:27017
   PORT=8000
   DEBUG=false
   ```

5. **Run the FastAPI server:**
   ```bash
   python server.py
   ```
   
   The server will start on `http://localhost:8000`
   
   **Server endpoints:**
   - `POST /analyze` – Analyze C code and return errors
   - `GET /interventions` – Retrieve educational content
   - `GET /health` – Server health check

### Extension Setup

1. **Navigate to the Extension directory:**
   ```bash
   cd "Demo Extension/neuromentor"
   ```

2. **Install Node dependencies:**
   ```bash
   npm install
   ```

3. **Compile TypeScript (optional, webpack handles this):**
   ```bash
   npm run compile
   ```

4. **Run the extension in VS Code:**
   - Open the `Demo Extension/neuromentor` folder in VS Code
   - Press **F5** to launch the Extension Development Host
   - A new VS Code window will open with NeuroMentor active
   - Create or open a `.c` file to see the extension in action

5. **(Optional) Run tests:**
   ```bash
   npm test
   ```

---

## Folder Structure

### `Demo Extension/neuromentor/`
The VS Code extension frontend written in TypeScript.

```
src/
├── extension.ts          # Main extension entry point
└── test/
    └── extension.test.ts # Unit tests

.vscode/
├── launch.json          # VS Code debugging configuration
├── settings.json        # Workspace settings
└── tasks.json           # Build tasks

package.json             # Extension metadata & dependencies
tsconfig.json            # TypeScript configuration
webpack.config.js        # Bundler configuration
```

**Key Responsibilities:**
- Registers language support for C files
- Communicates with backend server for error analysis
- Renders diagnostics and webview tutorial panels
- Manages caching and offline fallback

### `Backend/`
The FastAPI server and AI/ML components.

```
server.py               # FastAPI application & route handlers
server_debug.py         # Debug server with logging
interventions.json      # Educational content database
requirements.txt        # Python dependencies (listed above)

edlre_final_model/      # Fine-tuned CodeBERT model (binary files)
├── *.bin
├── *.safetensors
└── config.json

.venv_win/              # Windows virtual environment
```

**Key Responsibilities:**
- Rule Engine: Regex-based pattern matching for C errors
- CodeBERT Inference: Deep semantic analysis using fine-tuned transformer
- Gemini Integration: Advanced reasoning for unknown errors
- interventions.json Serving: Dynamic tutorial & explanation content
- MongoDB Integration: Storing error patterns and user feedback

### `Datasets/`
Training data and preprocessing scripts.

```
neuromentor_master_dataset.csv  # Main training dataset
c_error_dataset.csv             # C-specific error examples
extract_c_errors.py             # Data extraction utility
generate_dataset.py             # Dataset generation pipeline

metadata/
├── p00000.csv through p00131.csv  # Partitioned training samples
```

### `Model_Training/` (if applicable)
Fine-tuning pipeline for CodeBERT.

- **train_model.py** – Fine-tuning script using Hugging Face `transformers`
- **Results/** – Model checkpoints and evaluation metrics

---

## Configuration

### `interventions.json` Structure
This file is the **single source of truth** for all educational content:

```json
{
  "errors": [
    {
      "id": "INT_DIV",
      "name": "Integer Division",
      "severity": "warning",
      "description": "Integer division truncates fractional part...",
      "badCode": "int result = 7 / 2;  // result = 3",
      "goodCode": "double result = 7.0 / 2;  // result = 3.5",
      "explanation": "Use floating-point operands for precise calculations...",
      "videoKeywords": ["integer division C", "floating point"],
      "relatedErrors": ["TYPE_MISMATCH", "PRECISION_LOSS"]
    }
  ]
}
```

### Backend Configuration (`.env`)
```bash
# Google Gemini API
GEMINI_API_KEY=your_google_api_key

# Model paths
MODEL_PATH=./edlre_final_model

# Database
MONGODB_URI=mongodb://localhost:27017
DB_NAME=neuromentor

# Server
PORT=8000
HOST=0.0.0.0
DEBUG=false

# Logging
LOG_LEVEL=INFO
```

---

## Usage

1. **Open a C file** in VS Code with the NeuroMentor extension active
2. **Write or paste C code** – errors are detected in real-time
3. **Hover over red squiggles** (diagnostics) to see error summaries
4. **Click "Show Tutorial"** in the CodeLens or sidebar to view:
   - Error explanation
   - Bad vs. Good code examples
   - Video learning links
   - Related error patterns
5. **Fix the code** based on the tutorial feedback

### Example: Detecting Integer Division Error

**Bad Code:**
```c
#include <stdio.h>
int main() {
    int result = 7 / 2;  // Bug: integer division
    printf("%d\n", result);  // Prints 3, not 3.5
    return 0;
}
```

**NeuroMentor Detection:**
1. Rule Engine catches pattern: `int ... = ... / ...`
2. CodeBERT analyzes context and severity
3. Tutorial pane shows fix with explanation and YouTube link
4. User learns about floating-point arithmetic

---

## Development

### Running in Debug Mode

**Backend:**
```bash
cd Backend
python server_debug.py
```

**Extension:**
Press **F5** in VS Code from the `Demo Extension/neuromentor` folder, or run:
```bash
npm run compile && npm test
```

### Building for Release

**Extension:**
```bash
npm run package
```

This creates a `.vsix` file ready for distribution on the VS Code Marketplace.

### Training a New Model

```bash
cd Model_Training  # (if applicable)
python train_model.py \
    --train_data ../Datasets/neuromentor_master_dataset.csv \
    --output_dir ./models/edlre_v2 \
    --epochs 3 \
    --batch_size 8
```

---

## API Reference

### Analyze Code Endpoint
```
POST /analyze
Content-Type: application/json

{
  "code": "int x = 7 / 2;",
  "language": "c"
}

Response:
{
  "errors": [
    {
      "id": "INT_DIV",
      "line": 1,
      "column": 10,
      "severity": "warning",
      "message": "Integer division truncates fractional part",
      "intervention": { ... }
    }
  ]
}
```

### Get Interventions Endpoint
```
GET /interventions?ids=INT_DIV,NULL_PTR

Response:
{
  "interventions": [ ... ]
}
```

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Extension can't connect to server | Ensure `server.py` is running on `localhost:8000`; check firewall settings |
| Model files not found | Verify `edlre_final_model/` exists in `Backend/` directory |
| Gemini API errors | Check `.env` file; verify API key is valid and quota not exceeded |
| Slow inference on first run | CodeBERT model is loading; subsequent requests are cached (< 100ms) |
| MongoDB connection errors | Ensure MongoDB is running locally or `MONGODB_URI` points to valid server |
| TypeScript compilation errors | Run `npm install` and verify Node.js version >= 18 |

---

## Performance Metrics

- **Rule Engine:** < 5ms latency
- **CodeBERT Inference:** 50-200ms (first run cached)
- **Gemini API:** 500-2000ms (fallback only)
- **Overall Response:** < 2s for most errors

---

## Future Roadmap

- 🌍 **Multi-language Support** – Extend to Python, Java, JavaScript
- 📊 **Learning Analytics** – Track student progress and common errors
- 🎓 **Personalized Paths** – Adaptive tutorials based on learner level
- 🔗 **GitHub Integration** – Auto-analyze pull requests for educational feedback
- 📱 **Mobile Support** – Mobile web interface for on-the-go learning
- 🏆 **Gamification** – Badges and leaderboards for sustained engagement
- 🌐 **Internationalization** – Multi-language tutorials and UI

---

## License

This project is licensed under the **MIT License** – see LICENSE file for details.

---

## Contributing

We welcome contributions! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Standards
- Follow PEP 8 for Python code
- Follow TypeScript strict mode guidelines
- Add unit tests for new features
- Update documentation accordingly

---

## Contact & Support

For questions, bug reports, or feature requests, please:
- Open an issue on GitHub
- Contact the development team
- Check the [FAQ Wiki](https://github.com/neuromentor/wiki)

---

**Built with ❤️ for novice programmers worldwide.**

*Last Updated: February 2026*
