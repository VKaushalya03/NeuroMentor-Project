import * as vscode from 'vscode';
import axios from 'axios';

// Create a decoration type for highlighting the error line in red
const errorDecorationType = vscode.window.createTextEditorDecorationType({
    backgroundColor: 'rgba(241, 76, 76, 0.2)', // Light red background
    border: '1px solid rgba(241, 76, 76, 0.5)', // Red border
    isWholeLine: true,
    overviewRulerColor: 'rgba(241, 76, 76, 0.8)', // Shows red mark on the scrollbar
    overviewRulerLane: vscode.OverviewRulerLane.Right
});

export function activate(context: vscode.ExtensionContext) {
    console.log('NeuroMentor Sidebar Active!');

    const provider = new NeuroSidebarProvider(context.extensionUri);
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider("neuromentor.sidebar", provider)
    );

    // --- 🔐 NEW: LOGIN COMMAND 🔐 ---
    let loginCommand = vscode.commands.registerCommand('neuromentor.login', async () => {
        
        // 1. Ask for username
        const username = await vscode.window.showInputBox({
            prompt: "Enter your NeuroMentor username",
            placeHolder: "username"
        });
        if (!username) { return; }

        // 2. Ask for password
        const password = await vscode.window.showInputBox({
            prompt: "Enter your NeuroMentor password",
            placeHolder: "password",
            password: true // Hides the text as they type!
        });
        if (!password) { return; }

        try {
            // 3. Call your Python server on HUGGING FACE to verify
            const response = await axios.post('https://vishwak03-error-driven-learning-reinforcement-engine.hf.space/login', {
                username: username,
                password: password
            });

            if (response.data.success) {
                // Save the user securely in VS Code's global state
                await context.globalState.update('neuro_user', username);
                vscode.window.showInformationMessage(`✅ Successfully logged in as ${username}!`);
            } else {
                vscode.window.showErrorMessage(`❌ Login failed: ${response.data.error}`);
            }
        } catch (err) {
            vscode.window.showErrorMessage("❌ Failed to connect to NeuroMentor server.");
        }
    });

    context.subscriptions.push(loginCommand);


    // --- 🧠 UPDATED: ANALYZE COMMAND 🧠 ---
    let disposable = vscode.commands.registerCommand('neuromentor.analyze', async () => {
        
        // Check if the user is logged in securely from global state
        const loggedInUser = context.globalState.get<string>('neuro_user');
        
        if (!loggedInUser) {
            vscode.window.showWarningMessage("Please log in to NeuroMentor first! (Run command: 'NeuroMentor: Login')");
            return;
        }

        const editor = vscode.window.activeTextEditor;
        if (!editor) { return; }

        const code = editor.document.getText();
        
        vscode.commands.executeCommand('neuromentor.sidebar.focus');
        provider.showLoading();

        // Clear previous highlights before analyzing
        editor.setDecorations(errorDecorationType, []);

        try {
            console.log(`Sending to cloud server for user: ${loggedInUser}...`);
            
            // Send dynamic user_id to HUGGING FACE backend!
            const response = await axios.post('https://vishwak03-error-driven-learning-reinforcement-engine.hf.space/predict', {
                code: code,
                user_id: loggedInUser 
            });

            const data = response.data;

            // --- HIGHLIGHT THE ERROR LINE ---
            if (data.error_type !== "No Error" && data.error_line && data.error_line > 0) {
                // VS Code lines are 0-indexed, so we subtract 1 from the backend line number
                const lineIndex = data.error_line - 1;
                
                // Ensure the line exists in the document to prevent crashing
                if (lineIndex < editor.document.lineCount) {
                    const range = new vscode.Range(lineIndex, 0, lineIndex, 0);
                    editor.setDecorations(errorDecorationType, [range]);
                }
            }

            // Update the sidebar UI with the response data
            provider.updateContent(data);

        } catch (error) {
            console.error("Frontend caught an error:", error); // Logs actual error to Debug Console
            provider.showError();
        }
    });

    context.subscriptions.push(disposable);
}

class NeuroSidebarProvider implements vscode.WebviewViewProvider {
    private _view?: vscode.WebviewView;

    constructor(private readonly _extensionUri: vscode.Uri) {}

    public resolveWebviewView(webviewView: vscode.WebviewView) {
        this._view = webviewView;
        webviewView.webview.options = { enableScripts: true };
        
        webviewView.webview.onDidReceiveMessage(message => {
            if (message.command === 'openUrl') {
                vscode.env.openExternal(vscode.Uri.parse(message.url));
            }
        });

        this._view.webview.html = this._getHtmlForWebview(null);
    }

    public showLoading() {
        if (this._view) {
            this._view.webview.html = this._getHtmlForWebview("loading");
        }
    }

    public showError() {
        if (this._view) {
            this._view.webview.html = `
            <html><body style="color: white; padding: 10px; font-family: sans-serif;">
                <h3>❌ Connection Failed</h3>
                <p>Could not connect to the cloud server.</p>
                <p style="font-size: 10px; opacity: 0.7;">Check VS Code Debug Console for details.</p>
            </body></html>`;
        }
    }

    public updateContent(data: any) {
        if (this._view) {
            this._view.webview.html = this._getHtmlForWebview(data);
        }
    }

    private _getHtmlForWebview(data: any) {
        if (data === "loading") {
            return `
            <html><body style="color: white; font-family: var(--vscode-font-family); padding: 20px; text-align: center;">
                <h2>🧠 Thinking...</h2>
                <p>Analyzing logic & syntax...</p>
            </body></html>`;
        }

        if (!data) {
            return `
            <html><body style="color: white; font-family: var(--vscode-font-family); padding: 20px;">
                <h2>👋 NeuroMentor Ready</h2>
                <p>Open a C file and click "Analyze Code".</p>
            </body></html>`;
        }

        const tut = data.tutorial; 
        const isError = data.error_type !== "No Error";
        const color = isError ? "#F14C4C" : "#4EC9B0";
        const icon = isError ? "⚠️" : "✅";

        let hintText = (data.recommendation || "")
            .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
            .replace(/\n/g, '<br>');

        const showVideo = hintText.toLowerCase().includes("youtube") || 
                          hintText.toLowerCase().includes("watch") || 
                          (data.source && data.source.includes("GenAI"));
                          
        const videoQuery = tut ? `${tut.title} C programming fix` : 'C programming tutorial';
        const videoUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(videoQuery)}`;

        const errorBadge = (isError && data.total_errors) 
            ? `<div style="float: right; background: rgba(241, 76, 76, 0.2); color: #F14C4C; padding: 2px 6px; border-radius: 10px; font-size: 10px; font-weight: bold;">
                 ${data.total_errors} Error${data.total_errors > 1 ? 's' : ''} Found
               </div>` 
            : '';

        return `<!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <style>
                body { font-family: var(--vscode-font-family); padding: 10px; color: var(--vscode-editor-foreground); }
                .card { background-color: var(--vscode-editor-background); border: 1px solid var(--vscode-widget-border); border-radius: 6px; padding: 12px; margin-bottom: 15px; }
                .header { font-size: 14px; font-weight: bold; color: ${color}; margin-bottom: 5px; }
                .conf { font-size: 11px; opacity: 0.8; margin-bottom: 10px; }
                .hint { background: rgba(255,255,255,0.05); padding: 8px; border-radius: 4px; margin-top: 10px; border-left: 3px solid ${color}; line-height: 1.4; }
                
                h3 { margin-top: 0; font-size: 13px; text-transform: uppercase; opacity: 0.7; }
                .code-box { font-family: 'Courier New', monospace; padding: 8px; border-radius: 4px; font-size: 12px; margin-bottom: 8px; overflow-x: auto; }
                .bad { background: rgba(241, 76, 76, 0.1); border: 1px solid rgba(241, 76, 76, 0.3); }
                .good { background: rgba(78, 201, 176, 0.1); border: 1px solid rgba(78, 201, 176, 0.3); }
                
                .btn { 
                    display: block; width: 100%; box-sizing: border-box; padding: 10px; 
                    background: #FF0000; color: white; border: none; border-radius: 4px; 
                    cursor: pointer; text-align: center; margin-top: 10px; text-decoration: none; 
                    font-weight: bold; font-size: 12px; transition: 0.2s;
                }
                .btn:hover { background: #CC0000; }
                
                .fix-section { margin-top: 12px; padding-top: 10px; border-top: 1px solid rgba(255,255,255,0.1); }
            </style>
        </head>
        <body>
            <div class="card" style="border-color: ${color};">
                ${errorBadge}
                <div class="header">${icon} ${data.error_type}</div>
                <div class="conf">Source: ${data.source} | Conf: ${data.confidence}</div>
                
                ${isError && data.error_line && data.error_line > 0 ? 
                    `<div style="font-size: 11px; color: #F14C4C; margin-bottom: 8px;">📍 Issue found near line ${data.error_line}</div>` : ''}

                ${hintText ? `
                <div class="hint">
                    <b>Mentor Tip:</b><br>
                    ${hintText}
                </div>` : ''}
                
                ${showVideo && isError ? `<div onclick="openLink('${videoUrl}')" class="btn">▶️ Watch Video Tutorial</div>` : ''}
            </div>

            ${isError && tut ? `
            <div class="card">
                <h3>🎓 Micro-Tutorial</h3>
                <p><b>${tut.title}</b></p>
                <p style="font-size: 12px; opacity: 0.9;">${tut.concept}</p>
                
                <div class="fix-section">
                    <p style="font-size: 12px; margin-bottom: 5px;"><b>🛠️ How to Fix:</b></p>
                    <p style="font-size: 12px; opacity: 0.9;">${tut.fix}</p>
                </div>
                
                ${tut.bad ? `<div style="font-size: 11px; margin-top: 10px; margin-bottom: 2px;">❌ Avoid This:</div><div class="code-box bad">${tut.bad}</div>` : ''}
                ${tut.good ? `<div style="font-size: 11px; margin-bottom: 2px;">✅ Try This:</div><div class="code-box good">${tut.good}</div>` : ''}
            </div>
            ` : (!isError ? `
                <div class="card" style="border-color: #4EC9B0;">
                    <h3>🎉 Great Job!</h3>
                    <p>Your code logic looks solid. The AI Supervisor verified that your code is correct.</p>
                </div>
            ` : '')}

            <script>
                const vscode = acquireVsCodeApi();
                function openLink(url) {
                    vscode.postMessage({ command: 'openUrl', url: url });
                }
            </script>
        </body>
        </html>`;
    }
}

export function deactivate() {}