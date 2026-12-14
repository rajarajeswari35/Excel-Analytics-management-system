A full-stack **Excel Analytics Management System** built using the MERN stack (MongoDB, Express.js, React.js, and Node.js). This application helps users upload Excel and CSV files, analyze datasets, generate interactive visualizations, and manage their data through a user-friendly dashboard.

## 1.Features

- **User Authentication:** Secure user registration and login using JWT authentication.
- **Google Authentication:** Sign in using Google OAuth.
- **Excel File Upload:** Upload Excel (.xlsx, .xls) and CSV files.
- **Multiple File Upload:** Upload and manage multiple files.
- **Interactive Dashboard:** View uploaded files and their details.
- **Data Analysis:** Analyze spreadsheet data using different columns and aggregation methods.
- **Data Visualization:** Generate interactive Bar, Line, Pie, and Histogram charts.
- **Dynamic Aggregation:** Perform Sum, Average, and Count operations.
- **File Management:** View, download, and delete uploaded files.
- **Search Functionality:** Search and filter uploaded data.
- **Dark/Light Mode:** Switch between themes.
- **Responsive Design:** Access the application across different screen sizes.
- **Profile Management:** Manage user profile information.

## 2.Technologies Used

### Frontend
- React.js
- JavaScript
- HTML5
- CSS3
- Styled Components
- Chart.js
- React Router DOM
- Framer Motion
- Axios
- React Context API

### Backend
- Node.js
- Express.js
- REST API
- JWT Authentication
- Multer (File Upload)
- XLSX (Excel Processing)
- Bcrypt.js (Password Hashing)

### Database
- MongoDB
- Mongoose

### Tools
- Visual Studio Code
- Git
- GitHub
- npm
- Vercel
- Render

## 3.System Architecture

The application follows the MERN stack architecture.

1. **Frontend:** React.js provides the user interface for authentication, file uploads, dashboards, and data visualization.
2. **Backend:** Node.js and Express.js handle API requests, authentication, file processing, and business logic.
3. **Database:** MongoDB stores user information, uploaded file details, and parsed spreadsheet data.
4. **Data Processing:** XLSX processes Excel and CSV files and converts spreadsheet information into structured data.
5. **Visualization:** Chart.js displays analyzed information through interactive charts.

## 4.Project Structure

```text
Excel-Analytics-Management-System/
│
├── backend/
│   ├── middleware/
│   │   └── auth.js
│   ├── models/
│   │   ├── ExcelFile.js
│   │   └── User.js
│   ├── routes/
│   │   ├── auth.js
│   │   └── excel.js
│   ├── uploads/
│   ├── server.js
│   └── package.json
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── contexts/
│   │   ├── pages/
│   │   ├── api.js
│   │   ├── App.js
│   │   └── index.js
│   └── package.json
│
└── README.md
```

## 5.Installation and Setup

### Prerequisites

- Node.js (v14 or higher)
- MongoDB (Local or MongoDB Atlas)
- npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/rajarajeswari35/Excel-Analytics-management-system.git
```

```bash
cd Excel-Analytics-management-system
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file inside the backend directory:

```env
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
GOOGLE_CLIENT_ID=your_google_client_id
PORT=5000
NODE_ENV=development
FRONTEND_URI=http://localhost:3000
```

Start the backend server:

```bash
npm run dev
```

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file inside the frontend directory:

```env
REACT_APP_API_URL=http://localhost:5000
```

Start the React application:

```bash
npm start
```

The application will run at:

`http://localhost:3000`

## 6. API Endpoints

### Authentication APIs

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | User login |
| POST | `/api/auth/google` | Google authentication |
| GET | `/api/auth/profile` | Get user profile |
| PUT | `/api/auth/profile` | Update profile |
| POST | `/api/auth/refresh` | Refresh JWT token |

### Excel Management APIs

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/excel/upload` | Upload Excel/CSV files |
| GET | `/api/excel/files` | Retrieve uploaded files |
| GET | `/api/excel/:id/data` | Retrieve spreadsheet data |
| POST | `/api/excel/:id/analyze` | Analyze spreadsheet data |
| GET | `/api/excel/:id/download` | Download uploaded file |
| DELETE | `/api/excel/files/:id` | Delete uploaded file |

## 7. Data Visualization

The system supports different chart types:

- **Bar Chart:** Compare values across categories.
- **Line Chart:** Understand trends and patterns.
- **Pie Chart:** Visualize category-wise distributions.
- **Histogram:** Understand numerical data distributions.

Users can select X-axis and Y-axis columns and apply aggregation methods such as Sum, Average, and Count to generate meaningful visualizations.

## 8.Security Features

- JWT-based authentication.
- Password hashing using Bcrypt.
- Protected API routes.
- Input validation using Express Validator.
- Helmet security headers.
- Rate limiting.
- CORS configuration.

## 9.Deployment

- **Frontend:** Vercel
- **Backend:** Render
- **Database:** MongoDB Atlas

## Project Objective

The main objective of this project is to simplify spreadsheet data management and analysis by providing an interactive platform where users can upload datasets, process information, identify patterns, and visualize results without manually creating charts or performing repetitive calculations.
