# VIVO Mobile Distribution Platform

A full-stack mobile distribution and business management platform designed to streamline wholesale and retail operations through centralized inventory management, sales tracking, billing, credit monitoring, and business analytics.

## Overview

The VIVO Mobile Distribution Platform provides two dedicated business interfaces:

- **Wholesale Management:** Manage dealers, bulk purchases, wholesale orders, inventory, billing, and dealer credit.
- **Retail Management:** Manage customers, retail sales, billing, customer credit, and retail business performance.

The platform features role-based access, centralized product management, and interactive dashboards to support data-driven business decisions.

## Key Features

### Wholesale Management
- Product Management
- Inventory Management
- Wholesale Order Management
- Dealer Management
- Bulk Purchase Management
- Wholesale Billing
- Dealer Credit Tracking
- Wholesale Reports
- Wholesale Business Analytics

### Retail Management
- Product Catalogue
- Retail Sales Management
- Customer Management
- Retail Billing
- Customer Credit Tracking
- Retail Reports
- Retail Business Analytics

### Dashboard & Analytics
- Business performance overview
- Revenue and transaction tracking
- Outstanding payment monitoring
- Inventory and stock alerts
- Sales analytics with date filters
- Top-performing dealers and products
- Recent transactions and orders

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite |
| Backend | Python, FastAPI |
| Database | PostgreSQL |
| ORM | SQLAlchemy |
| Authentication | JWT-based Authentication |
| Styling | CSS |
| Icons | Lucide React |
| Version Control | Git & GitHub |

## Project Structure

```text
VIVO-Mobile-Distribution-Platform/
│
├── backend/
│   ├── app/
│   ├── requirements.txt
│   └── .env
│
├── frontend/
│   ├── public/
│   ├── src/
│   ├── package.json
│   └── vite.config.js
│
├── .gitignore
├── README.md
├── package.json
└── package-lock.json
```

## Getting Started

### Prerequisites

- Python 3.10+
- Node.js and npm
- PostgreSQL
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Avanthika-16/VIVO-Mobile-Distribution-Platform.git
cd VIVO-Mobile-Distribution-Platform
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Create and activate a virtual environment:

```bash
python -m venv venv
```

Windows:

```powershell
.\venv\Scripts\Activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Configure the database connection and required environment variables in a `.env` file.

Start the backend server:

```bash
uvicorn app.main:app --reload
```

Backend API:

`http://127.0.0.1:8000`

API Documentation:

`http://127.0.0.1:8000/docs`

### 3. Frontend Setup

Open a new terminal and navigate to the frontend:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Frontend:

`http://localhost:5173`

## Application Access

The platform provides separate role-based access for:

- Wholesale Administrator
- Retail Administrator

Each role has access to its respective business modules and analytics.

## Future Enhancements

- Cloud deployment and hosting
- Advanced predictive business analytics
- Automated inventory replenishment
- Enhanced reporting and data visualization
- Supplier and logistics integration

## Author

**Avanthika S**

B.Tech – Computer Science and Business Systems

## Repository

[GitHub – VIVO Mobile Distribution Platform](https://github.com/Avanthika-16/VIVO-Mobile-Distribution-Platform)

---

*Developed as a full-stack business management solution for mobile distribution operations.*
