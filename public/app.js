let selectedRoom = null;
const today = new Date().toISOString().split('T')[0];
document.addEventListener('DOMContentLoaded',()=>{checkIn.value=today; const t=new Date(); t.setDate(t.getDate()+1); checkOut.value=t.toISOString().split('T')[0]; loadRooms();});
async function loadRooms(){
  const q = new URLSearchParams({check_in:checkIn.value,check_out:checkOut.value,guests:guests.value});
  const res = await fetch('/api/rooms?'+q); const data = await res.json();
  rooms.innerHTML = data.map(r=>`<div class="room"><img src="${r.image}"><div class="room-body"><h3>${r.name}</h3><div class="muted">${r.type} · up to ${r.guests} guests</div><div class="price">Rs. ${r.price.toLocaleString()} <small>/ night</small></div><p>${r.description}</p><div class="badges">${r.amenities.slice(0,4).map(a=>`<span class="badge">${a}</span>`).join('')}</div><p><b>${r.available_rooms}</b> rooms available</p><button ${r.available_rooms<1?'disabled':''} onclick='openBooking(${JSON.stringify(r)})'>Book Now</button></div></div>`).join('') || '<p>No rooms available.</p>';
}
function openBooking(room){ selectedRoom=room; roomId.value=room.id; modalTitle.innerText='Book '+room.name; bookingModal.style.display='block'; confirmation.style.display='none'; }
function closeModal(){ bookingModal.style.display='none'; }
bookingForm.addEventListener('submit',async(e)=>{
  e.preventDefault();
  const payload={room_id:roomId.value,customer_name:customerName.value,email:email.value,phone:phone.value,check_in:checkIn.value,check_out:checkOut.value,adults:adults.value,children:children.value,rooms_count:roomsCount.value,coupon_code:coupon.value,payment_status:'paid_demo'};
  const res=await fetch('/api/bookings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}); const data=await res.json();
  if(!res.ok){alert(data.error||'Booking failed');return;}
  confirmation.style.display='block';
  confirmation.innerHTML=`<h3>Booking confirmed</h3><p>Your booking reference is <b>${data.booking_ref}</b></p><p>Total paid: <b>Rs. ${data.total.toLocaleString()}</b></p><a target="_blank" href="/api/invoice/${data.booking_ref}">Open invoice</a>`;
  bookingForm.reset(); loadRooms();
});
