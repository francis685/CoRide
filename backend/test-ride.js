// backend/test-ride.js

// 👇 I pasted your exact token here for you 👇
const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjM4MThlNjY5LTc4ZmUtNGExOS04OGE0LWE3ZDVmN2JhZGVlZCIsInJvbGUiOiJkcml2ZXIiLCJpYXQiOjE3NzA2NTk3NDIsImV4cCI6MTc3MDc0NjE0Mn0.Dw2jIPmuZVGjutxb4RLHhT4_iVpN0TcXmza17tp2I94"; 

async function testPostRide() {
    const url = 'http://localhost:5000/api/rides';
    
    // Tier-1 City Route: Electronic City -> Koramangala (Bangalore)
    const rideData = {
        origin_name: "Electronic City, Bangalore",
        destination_name: "Koramangala, Bangalore",
        
        // 📍 Real GPS Coordinates (Tier-1 Tech)
        origin_lat: 12.8399,  
        origin_lng: 77.6770,
        dest_lat: 12.9279,    
        dest_lng: 77.6271,
        
        distance_km: 12.5,
        start_time: "2026-02-10T09:00:00Z",
        seats: 3,
        vehicle_type: "car"
    };

    console.log("📡 Provisioning Tier-1 City Ride...");

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'x-auth-token': token 
            },
            body: JSON.stringify(rideData)
        });
        
        const data = await response.json();
        
        if (response.ok) {
            console.log("\n✅ RIDE DEPLOYED SUCCESSFULLY:");
            console.log(JSON.stringify(data, null, 2)); // Pretty print
        } else {
            console.log("\n❌ ERROR:", data);
        }
    } catch (error) {
        console.error("❌ NETWORK ERROR:", error);
    }
}

testPostRide();