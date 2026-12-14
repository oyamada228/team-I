
document.addEventListener("DOMContentLoaded", function () {

    const loginForm = document.getElementById("loginForm");

    if (!loginForm) {
        console.error("ログインフォームが見つかりません");
        return;
    }

    loginForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const account = document.getElementById("account").value.trim();
        const password = document.getElementById("password").value;
        const errorMessage = document.getElementById("errorMessage");

        errorMessage.textContent = "";

        // 仮ログイン
        const TEST_ACCOUNT = "test";
        const TEST_PASSWORD = "1234";

        if (account === TEST_ACCOUNT && password === TEST_PASSWORD) {

            alert("ログイン成功！");

            sessionStorage.setItem("isLogin", "true");
            sessionStorage.setItem("loggedIn", "true");

            window.location.href = "index.html";

        } else {

            errorMessage.textContent =
                "アカウントまたはパスワードが違います";

        }
    });

});
