const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = process.env.PORT || 3000;
const publicDir = path.join(__dirname, '../public');
const dbPath = path.join(__dirname, 'db.json');

const seed = {
  rooms: [
    {id:1,name:'Deluxe Room',type:'Deluxe',price:14000,guests:2,total_rooms:8,image:'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?q=80&w=1200',amenities:['King bed','Wifi','Breakfast','Smart TV'],description:'A clean modern room for comfortable business or family stay.',active:true},
    {id:2,name:'Deluxe Twin',type:'Twin',price:14000,guests:2,total_rooms:6,image:'https://images.unsplash.com/photo-1611892440504-42a792e24d32?q=80&w=1200',amenities:['Twin beds','Wifi','Breakfast','AC'],description:'Two separate beds with premium comfort and city-view feel.',active:true},
    {id:3,name:'Executive Room',type:'Executive',price:17000,guests:3,total_rooms:5,image:'https://images.unsplash.com/photo-1566665797739-1674de7a421a?q=80&w=1200',amenities:['King bed','Lounge access','Wifi','Breakfast'],description:'Executive comfort with extra space and refined interior.',active:true},
    {id:4,name:'Junior Suite',type:'Suite',price:19500,guests:3,total_rooms:4,image:'https://images.unsplash.com/photo-1590490360182-c33d57733427?q=80&w=1200',amenities:['Sofa','Mini bar','Wifi','Breakfast'],description:'Suite-style space with a premium sitting area.',active:true},
    {id:5,name:'Platinum Suite',type:'Suite',price:28500,guests:4,total_rooms:2,image:'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?q=80&w=1200',amenities:['Luxury suite','Lounge','Bathtub','Breakfast'],description:'Luxury suite for guests who need more comfort and privacy.',active:true},
    {id:6,name:'Royal Suite',type:'Premium Suite',price:33500,guests:4,total_rooms:1,image:'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?q=80&w=1200',amenities:['Premium suite','Lounge','Bathtub','Dining'],description:'Top-tier suite with royal space and premium finishing.',active:true}
  ],
  bookings: [],
  coupons: [{id:1,code:'WELCOME10',discount_percent:10,active:true}]
};

if (!fs.existsSync(dbPath)) fs.writeFileSync(dbPath, JSON.stringify(seed, null, 2));
const readDB = () => JSON.parse(fs.readFileSync(dbPath, 'utf8'));
const writeDB = db => fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
const send = (res, status, data, type='application/json') => { res.writeHead(status, {'Content-Type': type}); res.end(type==='application/json' ? JSON.stringify(data) : data); };
const parseBody = req => new Promise(resolve => { let body=''; req.on('data', c => body += c); req.on('end', () => resolve(body ? JSON.parse(body) : {})); });
const nightsBetween = (a,b) => Math.max(1, Math.ceil((new Date(b) - new Date(a))/(1000*60*60*24)));
const ref = () => 'HB-' + Math.random().toString(36).slice(2,8).toUpperCase();
const overlaps = (aIn,aOut,bIn,bOut) => aIn < bOut && aOut > bIn;
function bookedRooms(db, roomId, checkIn, checkOut){ return db.bookings.filter(b => b.room_id == roomId && b.booking_status !== 'cancelled' && overlaps(b.check_in,b.check_out,checkIn,checkOut)).reduce((s,b)=>s+Number(b.rooms_count||1),0); }
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASS || '12345';

function isAdminProtected(pathname, method) {
  if (pathname === '/admin.html' || pathname === '/admin.js') return true;
  if (pathname === '/api/reports') return true;
  if (pathname === '/api/bookings' && method === 'GET') return true;
  if (/^\/api\/bookings\/\d+$/.test(pathname)) return true;
  if (pathname === '/api/rooms' && method !== 'GET') return true;
  if (/^\/api\/rooms\/\d+$/.test(pathname)) return true;
  return false;
}

function checkAdminAuth(req) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Basic ')) return false;

  try {
    const decoded = Buffer.from(auth.slice(6), 'base64').toString('utf8');
    const splitIndex = decoded.indexOf(':');
    if (splitIndex === -1) return false;
    const user = decoded.slice(0, splitIndex);
    const pass = decoded.slice(splitIndex + 1);
    return user === ADMIN_USER && pass === ADMIN_PASS;
  } catch (err) {
    return false;
  }
}

function requireAdmin(req, res) {
  if (checkAdminAuth(req)) return true;
  res.writeHead(401, {
    'WWW-Authenticate': 'Basic realm="Admin Area"',
    'Content-Type': 'text/plain'
  });
  res.end('Admin login required');
  return false;
}
function serveStatic(req,res){
  let file = req.url === '/' ? '/index.html' : req.url.split('?')[0];
  const filePath = path.join(publicDir, file);
  if(!filePath.startsWith(publicDir) || !fs.existsSync(filePath)) return send(res,404,'Not found','text/plain');
  const ext = path.extname(filePath); const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
  send(res,200,fs.readFileSync(filePath),types[ext]||'text/plain');
}

http.createServer(async (req,res)=>{
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (isAdminProtected(url.pathname, req.method) && !requireAdmin(req, res)) {
    return;
  }

  const db = readDB();

  if (url.pathname === '/api/rooms' && req.method === 'GET') {
    const checkIn = url.searchParams.get('check_in'); const checkOut = url.searchParams.get('check_out'); const guests = Number(url.searchParams.get('guests') || 0);
    const rooms = db.rooms.filter(r=>r.active).map(r=>({ ...r, available_rooms: checkIn&&checkOut ? Math.max(0, r.total_rooms - bookedRooms(db,r.id,checkIn,checkOut)) : r.total_rooms })).filter(r=>!guests || r.guests>=guests);
    return send(res,200,rooms);
  }

  if (url.pathname === '/api/bookings' && req.method === 'GET') {
    const rows = db.bookings.slice().reverse().map(b => ({...b, room_name:(db.rooms.find(r=>r.id==b.room_id)||{}).name || 'Deleted room'}));
    return send(res,200,rows);
  }

  if (url.pathname === '/api/bookings' && req.method === 'POST') {
    const b = await parseBody(req); const room = db.rooms.find(r=>r.id==b.room_id && r.active);
    if(!room) return send(res,404,{error:'Room not found'});
    const roomsCount = Number(b.rooms_count || 1); const available = room.total_rooms - bookedRooms(db,room.id,b.check_in,b.check_out);
    if(available < roomsCount) return send(res,400,{error:'Not enough rooms available'});
    const nights = nightsBetween(b.check_in,b.check_out); const subtotal = room.price * nights * roomsCount;
    const coupon = db.coupons.find(c=>c.active && c.code.toLowerCase() === String(b.coupon_code||'').toLowerCase());
    const discount = coupon ? Math.round(subtotal * coupon.discount_percent / 100) : 0; const total = subtotal - discount;
    const booking = {id:Date.now(),booking_ref:ref(),room_id:room.id,customer_name:b.customer_name,email:b.email,phone:b.phone,check_in:b.check_in,check_out:b.check_out,adults:Number(b.adults||1),children:Number(b.children||0),rooms_count:roomsCount,nights,coupon_code:b.coupon_code||'',discount,subtotal,total,payment_status:b.payment_status||'paid_demo',booking_status:'confirmed',created_at:new Date().toISOString()};
    db.bookings.push(booking); writeDB(db); return send(res,200,{success:true,booking_ref:booking.booking_ref,total,subtotal,discount,nights});
  }

  const bookingPatch = url.pathname.match(/^\/api\/bookings\/(\d+)$/);
  if (bookingPatch && req.method === 'PATCH') {
    const body = await parseBody(req); const b = db.bookings.find(x=>x.id==bookingPatch[1]); if(!b) return send(res,404,{error:'Booking not found'});
    Object.assign(b, Object.fromEntries(Object.entries(body).filter(([_,v])=>v!==undefined && v!==''))); writeDB(db); return send(res,200,{success:true});
  }

  if (url.pathname === '/api/rooms' && req.method === 'POST') {
    const r = await parseBody(req); const id = Math.max(0,...db.rooms.map(x=>x.id))+1;
    db.rooms.push({...r,id,price:Number(r.price),guests:Number(r.guests),total_rooms:Number(r.total_rooms),amenities:String(r.amenities).split(',').map(x=>x.trim()),active:true}); writeDB(db); return send(res,200,{success:true,id});
  }

  const roomPatch = url.pathname.match(/^\/api\/rooms\/(\d+)$/);
  if (roomPatch && req.method === 'PATCH') {
    const r = await parseBody(req); const room = db.rooms.find(x=>x.id==roomPatch[1]); if(!room) return send(res,404,{error:'Room not found'});
    Object.assign(room,{...r,price:Number(r.price),guests:Number(r.guests),total_rooms:Number(r.total_rooms),amenities:Array.isArray(r.amenities)?r.amenities:String(r.amenities).split(',').map(x=>x.trim()),active:true}); writeDB(db); return send(res,200,{success:true});
  }
  if (roomPatch && req.method === 'DELETE') { const room = db.rooms.find(x=>x.id==roomPatch[1]); if(room) room.active=false; writeDB(db); return send(res,200,{success:true}); }

  if (url.pathname === '/api/reports' && req.method === 'GET') {
    const valid = db.bookings.filter(b=>b.booking_status !== 'cancelled');
    const byRoom = db.rooms.map(r=>{ const list=valid.filter(b=>b.room_id==r.id); return {name:r.name, bookings:list.length, earnings:list.reduce((s,b)=>s+b.total,0)}; });
    return send(res,200,{bookings:valid.length,earnings:valid.reduce((s,b)=>s+b.total,0),paid:valid.filter(b=>String(b.payment_status).startsWith('paid')).reduce((s,b)=>s+b.total,0),pending:valid.filter(b=>b.payment_status==='unpaid').length,byRoom});
  }

  const inv = url.pathname.match(/^\/api\/invoice\/([A-Z0-9-]+)$/);
  if(inv && req.method === 'GET'){
    const b = db.bookings.find(x=>x.booking_ref===inv[1]); if(!b) return send(res,404,'Invoice not found','text/plain'); const room = db.rooms.find(r=>r.id==b.room_id)||{};
    return send(res,200,`<!doctype html><html><head><title>Invoice ${b.booking_ref}</title><style>body{font-family:Arial;padding:40px}.box{max-width:760px;margin:auto;border:1px solid #ddd;padding:30px}.row{display:flex;justify-content:space-between;border-bottom:1px solid #eee;padding:10px 0}.total{font-size:24px;font-weight:bold}</style></head><body><div class="box"><h1>Hotel Booking Invoice</h1><p>Booking Ref: <b>${b.booking_ref}</b></p><div class="row"><span>Customer</span><b>${b.customer_name}</b></div><div class="row"><span>Room</span><b>${room.name}</b></div><div class="row"><span>Dates</span><b>${b.check_in} to ${b.check_out}</b></div><div class="row"><span>Nights</span><b>${b.nights}</b></div><div class="row"><span>Subtotal</span><b>Rs. ${b.subtotal}</b></div><div class="row"><span>Discount</span><b>Rs. ${b.discount}</b></div><div class="row total"><span>Total</span><b>Rs. ${b.total}</b></div><button onclick="window.print()">Print Invoice</button></div></body></html>`,'text/html');
  }

  serveStatic(req,res);
}).listen(PORT,()=>console.log(`Hotel booking app running on http://localhost:${PORT}`));
