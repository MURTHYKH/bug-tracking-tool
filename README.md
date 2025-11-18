# Bug Tracking Tool

A full-stack bug tracking application built with React, Node.js, Express, and SQLite.

## Features

- User authentication (Register/Login)
- Create, read, update, and delete bugs
- Assign bugs to team members
- Track bug status (Open, In Progress, Resolved, Closed)
- Add comments to bugs
- Filter and search functionality
- Responsive design

## Tech Stack

- **Frontend**: React.js, Material-UI
- **Backend**: Node.js, Express.js
- **Database**: SQLite
- **Authentication**: JWT

## Getting Started

### Prerequisites
- Node.js (v14 or higher)
- npm (comes with Node.js)

### Installation

1. Clone the repository
2. Install dependencies for both frontend and backend:
   ```bash
   # Install backend dependencies
   cd backend
   npm install
   
   # Install frontend dependencies
   cd ../frontend
   npm install
   ```

3. Set up the environment variables:
   - Create a `.env` file in the backend directory with:
     ```
     JWT_SECRET=your_jwt_secret
     PORT=5000
     ```

4. Start the development servers:
   ```bash
   # In the backend directory
   npm run dev
   
   # In a new terminal, in the frontend directory
   npm start
   ```

5. Open [http://localhost:3000](http://localhost:3000) to view the app in the browser.

## Project Structure

```
bug-tracking-tool/
├── backend/           # Backend server
│   ├── config/        # Database configuration
│   ├── controllers/   # Route controllers
│   ├── middleware/    # Custom middleware
│   ├── models/        # Database models
│   ├── routes/        # API routes
│   ├── utils/         # Utility functions
│   ├── app.js         # Express app setup
│   └── server.js      # Server entry point
└── frontend/          # Frontend React app
    ├── public/        # Static files
    └── src/
        ├── components/ # Reusable components
        ├── context/    # React context
        ├── pages/      # Page components
        ├── services/   # API services
        ├── App.js      # Main App component
        └── index.js    # Entry point
```

## API Endpoints

### Auth
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login user

### Bugs
- `GET /api/bugs` - Get all bugs
- `POST /api/bugs` - Create a new bug
- `GET /api/bugs/:id` - Get a single bug
- `PUT /api/bugs/:id` - Update a bug
- `DELETE /api/bugs/:id` - Delete a bug

### Comments
- `GET /api/bugs/:bugId/comments` - Get comments for a bug
- `POST /api/bugs/:bugId/comments` - Add a comment to a bug

## License

This project is open source and available under the [MIT License](LICENSE).
