# TaskFlow — Team Task Manager

TaskFlow is a full-stack web application designed for teams to create projects, assign tasks, and track progress with role-based access control.

## 🚀 Key Features
- **Authentication**: Secure Signup and Login using JWT.
- **Project Management**: Create and manage projects.
- **Team Management**: Add members to projects with Role-Based Access Control (Admin/Member).
- **Task Tracking**: Create tasks, set priorities, assign them to members, and track status through a Kanban-style board.
- **Dashboard**: View personal task statistics, overdue tasks, and a timeline of recent tasks across projects.
- **Responsive UI**: A stunning, modern, dark-mode UI with glassmorphism and micro-animations.

## 🔑 Demo / Test Access
- **Sign up**: You can sign up with your personal email to create your own workspace, projects, and tasks.
- **Test Login**: If you prefer not to sign up, you can use the following test credentials (assuming the database has been seeded/persisted):
  - **Email**: test@example.com
  - **Password**: password123

## 🛠 Technology Stack
- **Backend**: Node.js, Express.js
- **Database**: PostgreSQL (Production) / SQLite (Local Development) via Sequelize ORM
- **Frontend**: Vanilla JavaScript (SPA architecture), HTML5, CSS3
- **Security**: bcryptjs for password hashing, jsonwebtoken for API security

## 🏃‍♂️ Running Locally

1. Install dependencies:
   ```bash
   npm install
   ```

2. Setup environment variables:
   Create a `.env` file (or use the provided `.env.example` as a reference):
   ```env
   PORT=3000
   NODE_ENV=development
   JWT_SECRET=your_super_secret_key
   ```
   *Note: In development, the app uses a local SQLite database (`database.sqlite`).*

3. Start the server:
   ```bash
   npm start
   ```
   The application will be available at `http://localhost:3000`.

## 🌐 Deployment (Vercel)
This application is fully prepared for deployment on Vercel:
1. Push your code to GitHub.
2. In Vercel, import your repository.
3. In your project settings, add your `DATABASE_URL` (you can use a free PostgreSQL database from providers like Neon, Supabase, or Vercel Postgres).
4. Add your `JWT_SECRET` as an environment variable.
5. Vercel will automatically use `vercel.json` to deploy the Express backend as a serverless function and serve the frontend.

## 👥 Roles
- **Admin**: The project creator is automatically an Admin. Admins can add/remove members, change member roles, edit project details, and delete the project or its tasks.
- **Member**: Can view the project, edit task statuses, and add new tasks, but cannot remove users or delete the project.
