# Hotel Booking Web Application

Frontend: HTML, CSS, JavaScript  
Backend: Node.js  
Database: local JSON database file: `server/db.json`

## Run
```bash
npm install
npm start
```

Open:
- Customer site: http://localhost:3000
- Admin panel: http://localhost:3000/admin.html

## Included
- hotel / room search
- check-in / check-out
- guest and room count
- room types, photos, price per night
- availability check
- booking form
- demo online payment status
- booking confirmation
- cancel / modify booking from admin
- rooms add / edit / disable
- room availability management
- bookings list
- customer details
- payment status
- discount coupon WELCOME10
- check-in / check-out status
- invoice print page
- reports / earnings

Note: Payment is demo only. Connect Stripe, JazzCash, Easypaisa or bank gateway before live use.
Admin login has been added with basic password protection. Default username: `admin` and password: `12345`. Change these before live use, or set `ADMIN_USER` and `ADMIN_PASS` environment variables.
