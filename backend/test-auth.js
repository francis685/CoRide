// backend/test-auth.js
async function testSignup() {
    const url = 'http://localhost:5000/api/auth/register';
    
    // Changing email slightly so you don't get "User already exists" error on re-runs
    const randomNum = Math.floor(Math.random() * 1000);
    const mockUser = {
        full_name: "Francis Dsouza",
        email: `francis${randomNum}@coride.com`, 
        phone: `998877${randomNum}`,
        password: "securepassword123",
        role: "driver"
    };

    console.log("📡 Attempting to Register User:", mockUser.email);

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(mockUser)
        });
        
        const data = await response.json();
        
        if (response.ok) {
            console.log("\n✅ SUCCESS! SERVER RESPONSE:");
            console.log(data);
            console.log("\n🔑 YOUR JWT TOKEN (Copy this for later):");
            console.log(data.token);
        } else {
            console.log("\n❌ ERROR RESPONSE:", data);
        }
    } catch (error) {
        console.error("❌ NETWORK ERROR:", error);
        console.log("   (Make sure your server is running with 'npm run dev')");
    }
}

testSignup();