# 🃏 Real-Time Planning Poker

A free, open-source, and lightweight real-time Planning Poker application built for agile teams to estimate tasks effortlessly. No sign-ups, no database required—just share a link and start voting!

## ✨ Features

* **Instant Rooms:** Create a room with a single click or join an existing one using a 5-character code.
* **Shareable Invites:** Copy the room URL to let teammates join instantly. New users are seamlessly prompted for their name before entering the room.
* **Real-Time Sync:** Powered by Socket.io for instantaneous, lag-free voting updates.
* **Host Controls:** The room creator is automatically designated as the Host. The host can set the topic, reveal the cards, and start a new round.
* **Smart Calculation:** Automatically calculates the average estimation once cards are revealed.
* **Identity Persistence:** Remembers user names across sessions via browser `localStorage` (with a convenient "Change Name" feature).
* **Responsive Table:** A dynamic virtual poker table that seats users automatically.

## 🛠️ Tech Stack

* **Frontend:** React, React Router (`react-router-dom`), Socket.io-Client
* **Backend:** Node.js, Express, Socket.io
* **State Management:** Ephemeral (In-memory on the Node server—no database required)

## 🚀 Getting Started

### Prerequisites
Ensure you have [Node.js](https://nodejs.org/) installed.

### Installation

1. **Clone the repository:**
   ```
```text?code_stdout&code_event_index=2
File created at README.md

```bash
   git clone [https://github.com/yourusername/planning-poker.git](https://github.com/yourusername/planning-poker.git)
   cd planning-poker
   ```

2. **Install Backend Dependencies:**
   ```bash
   cd server
   npm install
   ```

3. **Install Frontend Dependencies:**
   ```bash
   cd ../client
   npm install
   ```

### Running the App Locally

You will need to run both the server and the client simultaneously in two different terminal windows.

**1. Start the Server:**
```bash
cd server
npm run dev  # or 'node index.js', typically runs on port 3001
```

**2. Start the Client:**
```bash
cd client
npm start    # or 'npm run dev' if you are using Vite
```

Open your browser and navigate to `http://localhost:3000` (or whichever port React/Vite opens).

## 💡 How to Use

1. **Enter the Lobby:** Type your name to get started.
2. **Create or Join:** Click "Create New Room" or enter a 5-letter code to join an existing session.
3. **Set the Topic:** If you are the host, click the topic bar at the top to set the current story/ticket being estimated.
4. **Vote:** Select a card from your deck. Your vote remains hidden until the host reveals the table.
5. **Reveal & Discuss:** The host clicks "Reveal Cards". The app calculates the average, and the team discusses the results.
6. **Next Round:** The host clicks "New Round" to reset the table and vote again.

## 🤝 Contributing

Contributions, issues, and feature requests are always welcome! Feel free to check the issues page if you want to contribute. 

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is [MIT](https://choosealicense.com/licenses/mit/) licensed. It is 100% free and open-source. Feel free to use it, modify it, and deploy it for your own teams!
