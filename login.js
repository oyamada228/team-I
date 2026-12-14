
const loginForm = document.getElementById("loginForm");

loginForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const account = document.getElementById("account").value;
    const password = document.getElementById("password").value;
    const errorMessage = document.getElementById("errorMessage");

    errorMessage.textContent = "";

    try {
        const response = await fetch("http://192.168.4.34:5157/api/Accounts/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                account: account,
                password: password
            })
        });

        const result = await response.json();

        if (response.ok) {
            alert("ログイン成功！");

            sessionStorage.setItem("isLogin", "true");
            sessionStorage.setItem("loggedIn", "true");

            window.location.href = "index.html";
        } else {
            errorMessage.textContent =
                result.message || "ログインに失敗しました";
        }

    } catch (error) {
        errorMessage.textContent = "APIに接続できませんでした";
        console.error(error);
    }
});
