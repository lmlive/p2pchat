
# BreezeChat Deployment Instructions

## Local Development

1.  **Clone the Repository**:
    ```bash
    git clone <repository-url>
    cd breezechat 
    ```
    (Replace `<repository-url>` with the actual URL and `breezechap` with the project directory name if different)

2.  **Install Dependencies**:
    Ensure you have Node.js (v18 or later) and npm installed.
    ```bash
    npm install
    ```

3.  **Run the Development Server**:
    ```bash
    npm run dev
    ```
    The application will typically be available at `http://localhost:9002` (or the port specified in your `package.json` dev script).

## Docker Deployment

This project includes a `Dockerfile` to build and run the application in a Docker container.

1.  **Build the Docker Image**:
    Navigate to the project's root directory (where the `Dockerfile` is located) and run:
    ```bash
    docker build -t breezechat .
    ```
    This command builds a Docker image and tags it as `breezechap`.

2.  **Run the Docker Container**:
    Once the image is built, you can run it as a container:
    ```bash
    docker run -p 3000:3000 breezechat
    ```
    This command maps port 3000 of the container to port 3000 on your host machine. The application will be accessible at `http://localhost:3000`.

    To run the container in detached mode (in the background):
    ```bash
    docker run -d -p 3000:3000 breezechat
    ```

## PeerJS Server Configuration

BreezeChat uses PeerJS for WebRTC signaling and establishing connections between users.

*   **Default Server**: By default, the application is configured to use the public PeerJS cloud server (`0.peerjs.com`). This requires no special setup.

*   **Using a Custom PeerJS Server**: If you prefer to use your own instance of PeerJS Server (for privacy, reliability, or custom features), follow these steps:
    1.  **Set up PeerJS Server**: You can deploy your own PeerJS server. One way is using the `peerjs` CLI globally:
        ```bash
        npm install -g peerjs
        peerjs --port 9000 --key peerjs --path /myapp
        ```
        (Adjust port, key, and path as needed. Refer to the [PeerJS Server documentation](https://github.com/peers/peerjs-server) for more options.)

    2.  **Configure in BreezeChat**:
        In the BreezeChat application, open the "Connection" panel and click the settings (gear) icon. You will find input fields for:
        *   **Host**: The hostname or IP address of your PeerJS server (e.g., `localhost` or `yourdomain.com`).
        *   **Port**: The port your PeerJS server is listening on (e.g., `9000`).
        *   **Path**: The path for the PeerJS server endpoint (e.g., `/myapp`).
        *   **Secure**: Check this if your server uses SSL/TLS.
        *   **API Key**: If your PeerJS server is configured to require an API key.

        Enter your server details. The application should attempt to reconnect to the new PeerJS server configuration.

## Notes

*   For production deployments, ensure your custom PeerJS server is robust, scalable, and secured (e.g., running over HTTPS with WSS for secure WebSockets).
*   WebRTC requires specific network configurations (e.g., STUN/TURN servers) for users behind restrictive firewalls or NATs. The public PeerJS server provides some STUN capabilities. For robust connectivity, especially in corporate environments, you might need to configure or provide your own TURN server. This application does not currently include explicit TURN server configuration within its UI but relies on what PeerJS itself uses or is configured with on the PeerServer.
