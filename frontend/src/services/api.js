// src/services/api.js

// ✅ Use the IP from your screenshot
const API_URL = 'http://172.17.2.215:5000/api'; 

export const loginUser = async (email, password) => {
    try {
        console.log(`Attempting login to: ${API_URL}/auth/login`); 
        const response = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        
        const data = await response.json();
        
        if (!response.ok) {
             throw new Error(data.message || "Login failed");
        }

        return data;
    } catch (error) {
        console.error("API Error:", error);
        return { error: error.message || "Network Request Failed" };
    }
};