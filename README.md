# 🌌 AURA | Premium E-Commerce Experience

AURA is a gorgeous, fully-featured, single-port full-stack E-Commerce application. It includes catalog browsing, a persistent cart, checkout processing, a visual order tracking stepper, role-based authorization (User/Admin), and store administration tools. 

Designed for public/GitHub use with **zero external server dependencies**, AURA runs instantly using **SQLite** via **Sequelize ORM** and serves a premium glassmorphic single-page frontend.

---

## 🛠️ Technology Stack & Library Ecosystem

AURA is built on a modern, decoupled web architecture. Here is the exhaustive catalog of technologies, libraries, and tools utilized in this project:

### 1. Frontend Technologies (Client-Side)
- **HTML5 (Semantic Web)**: Structured using native semantic elements (`<header>`, `<main>`, `<section>`, `<nav>`, `<footer>`) to optimize SEO indexing and facilitate accessibility screen-reading.
- **CSS3 (Custom Properties & Design System)**:
  - **CSS Variables**: System tokens defining dynamic typography sizes, borders, glassmorphic filters, and brand HSL colors.
  - **CSS Grid & Flexbox**: Responsive layouts handling elastic transitions across mobile displays, tablets, and fullscreen desktops.
  - **Glassmorphic Filters**: Blended backdrops (`backdrop-filter: blur(16px)`) creating a premium frosted-glass design feel.
  - **Animations & Keyframes**: Dynamic transitions on hover events, cart sliding drawers, skeleton screen loading blocks, and custom passcode vibration shakes on error.
- **Vanilla ES6+ JavaScript**:
  - **Fetch API (Asynchronous REST Controllers)**: Handles CORS-compliant, promise-based server calls for authentication, order processing, and product catalog requests.
  - **Custom SafeStorage Wrapper**: Intercepts DOM `localStorage` read/write errors. Spins up local in-memory fallback buffers if VS Code sandboxed iFrames block local storage cookies.
  - **SPA Client Router**: Evaluates path states (e.g. `/admin`, `/`) dynamically to handle single-page view transitions without full page reloads.

### 2. Backend Technologies (Server-Side)
- **Node.js (LTS v18/v20/v22)**: Cross-platform server runtime handling asynchronous process loops.
- **Express.js (REST API Routing)**:
  - Serves static catalog and media resources.
  - Registers endpoint routes with strict JSON parsing middleware hooks.
  - Wildcard handler routes all unmatched requests back to `index.html` to allow SPA client routing to work correctly.
- **bcryptjs (Cryptographic Hashing)**: Automatically salts and hashes database passwords using a secure round-10 algorithm.
- **jsonwebtoken (JWT Core Security)**: Generates HMAC SHA256 signatures holding encrypted user payloads for stateless authentication sessions.

### 3. Database & Object-Relational Mapping (ORM)
- **Sequelize ORM**:
  - Manages schemas and model definitions.
  - Performs atomic catalog stock adjustments during checkouts.
  - Supports SQL-dialect switching, making migration from SQLite to MySQL, PostgreSQL, or MariaDB zero-code.
- **SQLite3 Database Engine**:
  - Embedded file-system SQL database (`database.sqlite`).
  - Zero server setup required, running instantly on deployment.

### 4. Developer Tools & Verification Suites
- **nodemon**: Automatically watches directories and restarts the Node process on file updates during development.
- **Integration Test Script (`scripts/test-api.js`)**: Spawns an isolated Express test instance, tests standard product fetching APIs, authenticates JWT sessions, queries protected analytics counters, and cleanly shuts down.

---

## 🔒 Decoupled Sign-In Architecture (Customer vs. Admin)

AURA enforces complete structural separation between customer storefront actions and administrative capabilities.

### 1. Customer Authentication Modal (Public Storefront)
- Opened by clicking **"Sign In"** on the main header.
- Contains only **"Sign In"** (Email/Password) and **"Create Account"** panels.
- All registrations through this modal force the user's role to `'User'`.
- **Admin options, passkey input forms, or toggle buttons are completely hidden.**

### 2. Dedicated Administrator Portal (Staff Access Only)
- Accessible **exclusively** by appending `/admin` to the server root URL (e.g., `http://localhost:5000/admin`).
- If an unauthenticated user visits `/admin`, they are presented with a **fullscreen AURA Staff Access keypad page** rather than a standard login modal.
- Renders an interactive glassmorphic numeric keypad (0-9, CLEAR, CANCEL) and a 4-dot PIN indicator.
- Staff must enter the **4-digit Master Passkey** to gain access:
  - Key clicks fill the passcode dot indicators.
  - Hardware keydown events (0-9, Backspace, Escape) are also fully supported.
  - Upon entering the 4th digit, the keypad locks and auto-submits to the backend (`POST /api/auth/admin-pin`).
  - **On Success**: Authenticates the session, stores the admin JWT token, updates the header navigation, and redirects the user to the admin dashboard view.
  - **On Failure**: Displays an error message, triggers a shake animation on the dots, clears the inputs, and unlocks the keys for retry.

### 🚫 Administrative View & Cart Restrictions
- To prevent administrators from placing orders or maintaining shopping sessions:
  - When an admin logs in, a global `.user-is-admin` class is added to `document.body`.
  - A global CSS rule hides all storefront-exclusive components:
    ```css
    .user-is-admin .customer-only {
      display: none !important;
    }
    ```
  - This hides:
    1. The shopping cart button (`#cart-trigger`) in the header actions.
    2. The customer order tracking navigation links (`#nav-orders` and `#dropdown-link-orders`).
    3. The quick-add-to-cart buttons (`.btn-add-to-cart-quick`) on dynamic catalog cards.
    4. The quantity adjusters and add-to-cart actions inside the product details modal.

---

## 🔐 Credentials & Demo Accounts (Pre-Seeded)

For reviewer convenience, the database automatically seeds itself with test accounts and a master passkey on first launch.

| Access Type | Entry Point | Identifier / Email | Password / PIN | Description |
| :--- | :--- | :--- | :--- | :--- |
| **Customer User** | Header ➔ "Sign In" | `user@shop.com` | `user123` | Regular customer account with personal shopping cart and order history. |
| **Master Admin PIN** | URL path: `/admin` | *Custom Keypad* | `8899` | Keypad code used to instantly unlock the staff dashboard. |
| **Admin User** | Header ➔ "Sign In" | `admin@shop.com` | `admin123` | Administrative credentials used for database-level JWT generation. |

---

## ✨ Features Breakdown

### 🛍️ Unified Catalog & Indian Rupee (₹) Pricing
- All item prices are displayed in **Indian Rupees (₹)**.
- Catalog items are categorized into:
  1. **Physical Goods**: e.g., Wireless Headphones (₹14,999), Smart Watches (₹4,999), Ergonomic Office Chairs (₹8,999).
  2. **Digital Products**: e.g., Mastery E-Books (₹499), Design Templates (₹999), Development Courses (₹2,999).
  3. **Services**: e.g., Cloud Consultation (₹15,000/hr), Website Maintenance (₹4,999/mo).

### 💳 Interactive UPI Payment Simulator
- During checkout, select **UPI** to activate simulated UPI billing.
- Presents options for **PhonePe, Google Pay, Paytm, or BHIM UPI**.
- Triggers a secure NPCI-styled UPI PIN overlay prompting the user for their **6-digit UPI PIN**.
- Simulates real bank verification flow:
  - Connects to the bank server securely.
  - Authenticates the transaction for the exact order total in ₹.
  - Triggers a mock debit transition with user-facing bank notifications.

### 📦 Real-Time Visual Order Stepper
- Customers can track the progress of their orders on the **"My Orders"** page.
- Progress is animated on a responsive, 4-stage visual timeline stepper:
  `Pending` ➔ `Processing` ➔ `Shipped` ➔ `Delivered`
- Admin changes to shipment statuses update the customer's visual tracking indicators in real-time.

### 📊 Admin Control Panel
- **Store Analytics**: Real-time sales metrics (Total Revenue, Orders Logged, Active Listings, and low-stock alerts when items run below 5 units).
- **Inventory Management**: Full CRUD operations. Add new listings with category selection, set prices, and control stock. Edit details or remove listings.
- **Logistics Center**: Manage customer orders. A live dashboard displays recipient details, ordered items, payment methods, and an interactive status selector to transition shipment phases.

---

## 🚀 Directory Structure & Component Map

```
e_commerce/
│
├── config/             # Database connection setups
├── controllers/        # REST API controllers
│   ├── authController.js    # Register, Login, Me, and Admin PIN APIs
│   ├── productController.js # Product catalog query filters and Admin CRUD
│   ├── orderController.js   # Cart checkout, stock check, and status update APIs
│   └── adminController.js   # Admin analytics stats builder
│
├── db/                 # Database configurations
│   ├── models.js       # Sequelize schemas (User, Product, Order, OrderItem)
│   └── seed.js         # Auto-seeding logic
│
├── middleware/         # Token validation modules
│   └── auth.js         # JWT validation & role-checking middlewares
│
├── public/             # Static frontend single-page app
│   ├── css/
│   │   └── style.css   # Frosted glass css variables and animations
│   ├── js/
│   │   ├── auth.js     # Client-side Auth & SafeStorage helpers
│   │   ├── admin.js    # Admin dashboard DOM managers
│   │   └── app.js      # Main SPA routing and catalog handlers
│   └── index.html      # SPA HTML structure
│
├── scripts/            # Script folder
│   └── test-api.js     # Automated API verification test suite
│
├── server.js           # Express main server entry point
├── package.json        # Project metadata and dependencies
└── README.md           # Extensive reviewer documentation
```

---

## 🛠️ Installation & Project Setup

Ensure you have [Node.js](https://nodejs.org/) installed (v18+ recommended).

### 1. Clone the project & install dependencies
Open a terminal in the project directory:
```bash
npm install
```

### 2. Environment Variables
A default `.env` file is automatically created. You can verify or customize it:
```env
PORT=5000
JWT_SECRET=ecommerce_premium_jwt_secret_token_key_13579
NODE_ENV=development
```

### 3. Start the Server
Start the production-ready server:
```bash
npm start
```
For automatic code reloads in development (utilizing nodemon):
```bash
npm run dev
```

### 4. Access the App
Open your browser and navigate to:
- **Public Storefront**: `http://localhost:5000`
- **Admin Gateway**: `http://localhost:5000/admin`

> [!NOTE]
> On the first boot, the application detects that the SQLite database (`database.sqlite`) is empty and **automatically seeds** it with premium sample products, test categories, and customer/staff accounts.

---

## 📡 REST API Reference

All requests must send a JSON payload and headers. JWT endpoints expect `Authorization: Bearer <token>`.

### 🔑 Authentication
- `POST /api/auth/register` - Registers a new user. Role is forced to `'User'`.
- `POST /api/auth/login` - Authenticates user credentials. Returns JWT token and details.
- `POST /api/auth/admin-pin` - Authenticates the 4-digit Master Passkey (`8899`) and returns admin JWT credentials.
- `GET /api/auth/me` - Verifies token validity and returns current user details.

### 🏷️ Products Catalog
- `GET /api/products` - List products (supports query filters: `category`, `search`, and `sort`).
- `GET /api/products/:id` - Fetch specifications for a single product.
- `POST /api/products` - Add a new product to inventory (Admin Only).
- `PUT /api/products/:id` - Modify pricing, categories, descriptions, or stock levels (Admin Only).
- `DELETE /api/products/:id` - Delete an item from the inventory (Admin Only).

### 📦 Customer Orders
- `POST /api/orders` - Places a new order, process payments, and deducts catalog stock (User Protected).
- `GET /api/orders` - Retrieves order history for the logged-in customer (User Protected).
- `GET /api/orders/:id` - Retrieves detailed tracking status and invoice items for a single order (User Protected).
- `GET /api/orders/all` - List all orders across the storefront (Admin Only).
- `PUT /api/orders/:id/status` - Transition the shipment phase of an order (Admin Only).

### 📊 Admin Analytics
- `GET /api/admin/stats` - Pull total store revenue, low stock listings, and order volumes (Admin Only).

---

## 🔌 Production Database Migrations (Optional)

AURA is configured with Sequelize, making database migration simple. To switch your database in production:

1. Install the appropriate driver package:
   - For **MySQL**: `npm install mysql2`
   - For **PostgreSQL**: `npm install pg pg-hstore`
2. Update your `.env` configuration file:
   ```env
   DB_DIALECT=mysql     # Or 'postgres'
   DB_NAME=e_commerce
   DB_USER=your_db_user
   DB_PASSWORD=your_db_password
   DB_HOST=localhost
   ```
3. The server will dynamically pick up these environment parameters and connect to the database.

---

## 🚦 Verification & Test Suite

We have provided an automated testing script to verify the integrity of the database, product routing, and admin authentication.

Run the test suite in your terminal:
```bash
node scripts/test-api.js
```

### Test Step Execution:
1. Spawns an isolated server instance on port `5001`.
2. Queries the `/api/products` endpoint to confirm that product catalogs and Indian Rupee prices load correctly.
3. Submits mock credentials (`admin@shop.com` / `admin123`) to the `/api/auth/login` endpoint to verify authentication.
4. Uses the acquired JWT to fetch secure administrative metrics from `/api/admin/stats`.
5. Shuts down the test server cleanly.
