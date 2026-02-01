import * as vscode from 'vscode';
import axios from 'axios';

// --- NO HARDCODED TUTORIALS! ---
// The extension now relies entirely on the server's "data.tutorial" object.

export function activate(context: vscode.ExtensionContext) {
    console.log('NeuroMentor Sidebar Active!');

    const provider = new NeuroSidebarProvider(context.extensionUri);
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider("neuromentor.sidebar", provider)
    );

    let disposable = vscode.commands.registerCommand('neuromentor.analyze', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) { return; }

        const code = editor.document.getText();
        
        vscode.commands.executeCommand('neuromentor.sidebar.focus');
        provider.showLoading();

        try {
            console.log("Sending to server...");
            const response = await axios.post('http://127.0.0.1:8080/predict', {
                code: code,
                user_id: "demo_evaluator_01"
            });

            // The server now sends the FULL tutorial object inside response.data
            // We just pass it directly to the view.
            provider.updateContent(response.data);

        } catch (error) {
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

        webviewView.webview.html = this._getHtmlForWebview(null);
    }

    public showLoading() {
        if (this._view) {
            this._view.webview.html = this._getHtmlForWebview("loading");
        }
    }

    public showError() {
        if (this._view) {
            this._view.webview.html = `
            <html><body style="color: white; padding: 10px;">
                <h3>❌ Connection Failed</h3>
                <p>Is the Python server running?</p>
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
            <html><body style="color: white; font-family: sans-serif; padding: 20px; text-align: center;">
                <h2>🧠 Thinking...</h2>
                <p>Analyzing logic & syntax...</p>
            </body></html>`;
        }

        if (!data) {
            return `
            <html><body style="color: white; font-family: sans-serif; padding: 20px;">
                <h2>👋 NeuroMentor Ready</h2>
                <p>Open a C file and run "Analyze Code".</p>
            </body></html>`;
        }

        // --- EXTRACT DATA DIRECTLY FROM SERVER RESPONSE ---
        const tut = data.tutorial; 
        const color = data.error_type === "No Error" ? "#4EC9B0" : "#F14C4C";
        const icon = data.error_type === "No Error" ? "✅" : "⚠️";

        // Format Hints
        let hintText = data.recommendation
            .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
            .replace(/\n/g, '<br>');

        // Video Link Logic
        // Show video if GenAI suggests it, or if source is GenAI
        const showVideo = hintText.toLowerCase().includes("youtube") || 
                          hintText.toLowerCase().includes("watch") || 
                          (data.source && data.source.includes("GenAI"));
                          
        const videoQuery = `${tut.title} C programming fix`;
        const videoUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(videoQuery)}`;

        return `<!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <style>
                body { font-family: var(--vscode-font-family); padding: 10px; color: var(--vscode-editor-foreground); }
                .card { background-color: var(--vscode-editor-background); border: 1px solid var(--vscode-widget-border); border-radius: 6px; padding: 12px; margin-bottom: 15px; }
                .header { font-size: 14px; font-weight: bold; color: ${color}; margin-bottom: 5px; }
                .conf { font-size: 11px; opacity: 0.8; margin-bottom: 10px; }
                .hint { background: rgba(255,255,255,0.1); padding: 8px; border-radius: 4px; margin-top: 10px; border-left: 3px solid ${color}; line-height: 1.4; }
                
                h3 { margin-top: 0; font-size: 13px; text-transform: uppercase; opacity: 0.7; }
                .code-box { font-family: 'Courier New', monospace; padding: 8px; border-radius: 4px; font-size: 12px; margin-bottom: 8px; }
                .bad { background: rgba(241, 76, 76, 0.1); border: 1px solid rgba(241, 76, 76, 0.3); }
                .good { background: rgba(78, 201, 176, 0.1); border: 1px solid rgba(78, 201, 176, 0.3); }
                
                .btn { 
                    display: block; 
                    width: 100%; 
                    box-sizing: border-box; 
                    padding: 10px; 
                    background: #FF0000; 
                    color: white; 
                    border: none; 
                    border-radius: 4px; 
                    cursor: pointer; 
                    text-align: center; 
                    margin-top: 10px; 
                    text-decoration: none; 
                    font-weight: bold;
                    font-size: 12px;
                }
                .btn:hover { background: #CC0000; }
                
                .fix-section { margin-top: 12px; padding-top: 10px; border-top: 1px solid rgba(255,255,255,0.1); }
            </style>
        </head>
        <body>
            <div class="card">
                <div class="header">${icon} ${data.error_type}</div>
                <div class="conf">Source: ${data.source} | Confidence: ${data.confidence}</div>
                <div class="hint">
                    <b>Mentor Tip:</b><br>
                    ${hintText}
                </div>
                ${showVideo ? `<div onclick="openLink('${videoUrl}')" class="btn">▶️ Watch Video Tutorial</div>` : ''}
            </div>

            ${data.error_type !== "No Error" ? `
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
            ` : `<div class="card" style="border-color: #4EC9B0;"><h3>🎉 Great Job!</h3><p>Your code logic looks solid.</p></div>`}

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