// backend/force-user.js
// No import needed for Node v18+!

// 👇 SETTINGS
const API_URL = 'http://localhost:5000/api/auth';
const EMAIL = 'test@test.com';
const PASSWORD = '123456'; 

async function createEasyUser() {
    console.log("🛠️ CREATING EASY USER...");

    // 1. REGISTER
    try {
        const response = await fetch(`${API_URL}/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                full_name: "Test Driver",
                email: EMAIL,
                password: PASSWORD,
                phone: "0000000000",
                role: "driver"
            })
        });
        
        const data = await response.json();
        
        if (data.token) {
            console.log("\n✅ USER CREATED SUCCESSFULLY!");
        } else if (data.msg === "User already exists") {
            console.log("\n⚠️ User already exists (That's fine, password is 123456)");
        } else {
            console.log("\n❌ Error:", data);
        }

    } catch (err) {
        console.log("❌ Server not running? Error:", err.message);
    }
}

createEasyUser();