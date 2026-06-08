# AI Girlfriend - Backend

This is the backend service for the AI Girlfriend application. It is built using Node.js, Express, TypeScript, and utilizes WebSockets (Socket.io) for real-time interactions.

## Key Technologies
- **Express & TypeScript**: Robust API structure.
- **Socket.io**: Real-time bidirectional event-based communication.
- **Mongoose**: MongoDB object modeling for Node.js.
- **node-edge-tts**: Text-to-Speech integration.
- **Multer**: Handling file uploads.

## Setup & Installation

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up environment variables:
   Create a `.env` file based on the required variables (e.g., MongoDB URI, API keys).

4. Start the development server:
   ```bash
   npm run dev
   ```
   This will run the server using `ts-node` for hot-reloading in development.

## Scripts
- `npm run dev` or `npm start` - Starts the development server.
- `npm run build` - Compiles TypeScript to JavaScript.
