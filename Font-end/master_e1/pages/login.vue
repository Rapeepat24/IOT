<template>
  <div class="login-container">
    <v-card class="pa-6 login-card" elevation="10">
      <v-card-title class="text-center">
        <v-icon icon="mdi-account-circle" size="50" color="primary"></v-icon>
        <h2 class="mt-2">เข้าสู่ระบบ</h2>
      </v-card-title>

      <v-form ref="form" lazy-validation>
        <v-text-field
          v-model="email"
          label="E-mail"
          prepend-icon="mdi-email"
          type="email"
          required
        ></v-text-field>

        <v-text-field
          v-model="password"
          label="Password"
          prepend-icon="mdi-lock"
          type="password"
          required
        ></v-text-field>

        <div class="d-flex flex-column">
          <v-btn
            class="mt-4"
            color="primary"
            block
            @click="doLogin"
            :loading="loading"
          >
            Login
          </v-btn>

          <v-btn class="mt-2" color="error" block @click="reset">
            Reset Form
          </v-btn>
        </div>
      </v-form>
    </v-card>
  </div>
</template>

<script>
import axios from "axios";

export default {
  data() {
    return {
      email: "",
      password: "",
      loading: false,
    };
  },
  methods: {
    async doLogin() {
      if (!this.email || !this.password) {
        alert("กรุณากรอกอีเมลและรหัสผ่าน");
        return;
      }

      this.loading = true;
      try {
        // เรียก API /login ของ backend
        const response = await axios.post("http://localhost:7000/login", {
          email: this.email,
          password: this.password,
        });

        if (response.data.status === "ok") {
          const token = response.data.token;
          localStorage.setItem("token", token);

          alert("เข้าสู่ระบบสำเร็จ!");
          // ไปหน้า ShowData
          this.$router.push("/showData");
        } else {
          alert("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
          this.reset();
        }
      } catch (error) {
        console.error("Login error:", error);
        alert("เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์");
      } finally {
        this.loading = false;
      }
    },

    reset() {
      this.email = "";
      this.password = "";
    },
  },
};
</script>

<style scoped>
.login-container {
  min-height: 100vh;
  display: flex;
  justify-content: center;
  align-items: center;
  background: linear-gradient(135deg, #6dd5ed 0%, #2193b0 100%);
}

.login-card {
  width: 350px;
  border-radius: 16px;
  background: #fff;
}
</style>
