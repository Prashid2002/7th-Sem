document.addEventListener('DOMContentLoaded', () => {

    // --- DOM Element Selection ---
    const repoForm = document.getElementById('repo-form');
    const repoUrlInput = document.getElementById('repo-url');
    const ingestButton = document.getElementById('ingest-button');
    const statusBar = document.getElementById('status-bar');

    const chatContainer = document.getElementById('chat-container');
    const messageList = document.getElementById('message-list');
    const chatForm = document.getElementById('chat-form');
    const chatInput = document.getElementById('chat-input');
    const sendButton = document.getElementById('send-button');

    // --- State ---
    let currentRepoId = null;
    const API_BASE_URL = 'http://localhost:8000'; // Your FastAPI server

    // --- Event Listeners ---

    /**
     * Handles the submission of the repository URL.
     * This kicks off the asynchronous ingestion process on the back-end.
     */
    repoForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const repoUrl = repoUrlInput.value;
        if (!repoUrl) return;

        // Update UI to show loading
        statusBar.textContent = 'Starting analysis... This may take a few moments.';
        ingestButton.disabled = true;
        ingestButton.textContent = 'Analyzing...';
        chatContainer.classList.add('hidden'); // Hide chat if a new repo is submitted

        try {
            const response = await fetch(`${API_BASE_URL}/api/v1/ingest`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ repo_url: repoUrl }),
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.detail || 'Failed to start ingestion.');
            }

            const data = await response.json();
            currentRepoId = data.repo_id; // Store the repo_id for chat
            
            // Update UI to show success and readiness
            const repoName = repoUrl.split('/').pop() || 'repository';
            statusBar.textContent = `✅ Repo '${repoName}' is ready! Ask me anything.`;
            chatContainer.classList.remove('hidden');
            chatInput.disabled = false;
            sendButton.disabled = false;

        } catch (error) {
            console.error('Ingestion error:', error);
            statusBar.textContent = `❌ Error: ${error.message}`;
        } finally {
            ingestButton.disabled = false;
            ingestButton.textContent = 'Analyze Repo';
        }
    });

    /**
     * Handles sending a chat query to the back-end.
     * This function uses the Fetch API to handle a POST request that returns a stream.
     */
    chatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const query = chatInput.value;
        if (!query || !currentRepoId) return;

        // Display the user's message immediately
        addMessage('user', query);
        chatInput.value = ''; // Clear input
        chatInput.disabled = true;
        sendButton.disabled = true;

        // Create a placeholder for the bot's streaming response
        const botMessageElement = addMessage('bot', '🤖');

        try {
            const response = await fetch(`${API_BASE_URL}/api/v1/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    repo_id: currentRepoId,
                    query: query,
                }),
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.detail || 'Failed to get chat response.');
            }

            // --- Handle the Streaming Response ---
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let streamingText = '';
            botMessageElement.textContent = ''; // Clear the '🤖' placeholder

            while (true) {
                const { value, done } = await reader.read();
                if (done) {
                    break; // Stream finished
                }
                
                // Append the new chunk of text to our streaming text
                const token = decoder.decode(value, { stream: true });
                streamingText += token;
                
                // Update the bot's message bubble in real-time
                botMessageElement.textContent = streamingText;
                
                // Auto-scroll to the bottom
                scrollToBottom();
            }

        } catch (error) {
            console.error('Chat error:', error);
            botMessageElement.textContent = `Sorry, an error occurred: ${error.message}`;
            botMessageElement.classList.add('error-message');
        } finally {
            // Re-enable chat input
            chatInput.disabled = false;
            sendButton.disabled = false;
            chatInput.focus();
        }
    });

    // --- Utility Functions ---

    /**
     * Adds a new message bubble to the chat window.
     * @param {'user' | 'bot'} sender - The sender of the message.
     * @param {string} text - The message content.
     * @returns {HTMLElement} The created message element.
     */
    function addMessage(sender, text) {
        const messageElement = document.createElement('div');
        messageElement.classList.add('message', `${sender}-message`);
        messageElement.textContent = text;
        messageList.appendChild(messageElement);
        scrollToBottom();
        return messageElement;
    }

    /**
     * Scrolls the message list to the bottom.
     */
    function scrollToBottom() {
        messageList.scrollTop = messageList.scrollHeight;
    }
});