<template>
  <admin-layout>
    <v-sheet border rounded class="full-screen-content">
      <v-data-table
        :headers="headers"
        :items="users"
        :hide-default-footer="(users?.length || 0) < 11"
      >
        <!-- แถบเครื่องมือด้านบน -->
        <template v-slot:top>
          <v-toolbar flat>
            <v-toolbar-title>
              <v-icon color="medium-emphasis" icon="mdi-account-group" size="x-small" start></v-icon>
              สมาชิก
            </v-toolbar-title>

            <v-btn color="warning" @click="logout">Logout</v-btn>

            <v-btn class="me-2" prepend-icon="mdi-plus" rounded="lg" text border @click="add">เพิ่มสมาชิก</v-btn>
          </v-toolbar>
        </template>

        <!-- ปุ่มแก้ไข/ลบ -->
        <template v-slot:item.actions="{ item }">
          <div class="d-flex ga-2 justify-end">
            <v-icon color="medium-emphasis" icon="mdi-pencil" size="small" @click="edit(item)"></v-icon>
            <v-icon color="medium-emphasis" icon="mdi-delete" size="small" @click="remove(item.id)"></v-icon>
          </div>
        </template>

        <!-- เมื่อไม่มีข้อมูล -->
        <template v-slot:no-data>
          <v-btn prepend-icon="mdi-backup-restore" rounded="lg" text border @click="loadUsers">โหลดข้อมูล</v-btn>
        </template>
      </v-data-table>
    </v-sheet>

    <!-- Dialog เพิ่ม/แก้ไข -->
    <v-dialog v-model="dialog" max-width="500">
      <v-card>
        <v-card-title>{{ isEditing ? "แก้ไขสมาชิก" : "เพิ่มสมาชิก" }}</v-card-title>
        <v-card-text>
          <v-row>
            <v-col cols="12" md="6">
              <v-text-field v-model="record.email" label="Email"></v-text-field>
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field v-model="record.password" label="Password"></v-text-field>
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field v-model="record.status" label="Status"></v-text-field>
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field v-model="record.dep" label="Department"></v-text-field>
            </v-col>
          </v-row>
        </v-card-text>
        <v-divider></v-divider>
        <v-card-actions>
          <v-btn text @click="dialog = false">Cancel</v-btn>
          <v-spacer></v-spacer>
          <v-btn color="primary" @click="save">{{ isEditing ? "Update" : "Save" }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </admin-layout>
</template>

<script>
import axios from "axios";
import { io } from "socket.io-client";
import AdminLayout from "@/layouts/admin.vue";

export default {
  components: { AdminLayout },
  data() {
    return {
      users: [],
      dialog: false,
      isEditing: false,
      record: { id: "", email: "", password: "", status: "active", dep: "" },
      DEFAULT_RECORD: { id: "", email: "", password: "", status: "active", dep: "" },
      socket: null,
      headers: [
        { title: "ID", key: "id", align: "start" },
        { title: "Email", key: "email" },
        { title: "Password", key: "password" },
        { title: "Status", key: "status" },
        { title: "Department", key: "dep" },
        { title: "Actions", key: "actions", sortable: false },
      ],
    };
  },
  mounted() {
    this.socket = io("http://localhost:7000");
    this.socket.on("connect", () => console.log("Socket connected:", this.socket.id));
    this.socket.on("users_update", (data) => {
      console.log("Received real-time users:", data);
      this.users = data;
    });

    this.loadUsers();
  },
  methods: {
    async loadUsers() {
      try {
        const token = localStorage.getItem("token");
        if (!token) return this.$router.push("/login");

        const res = await axios.get("http://localhost:7000/users", {
          headers: { Authorization: `Bearer ${token}` },
        });
        this.users = res.data;
      } catch (err) {
        console.error("Error loading users:", err);
        this.users = [];
      }
    },
    logout() {
      localStorage.removeItem("token");
      this.$router.push("/login");
    },
    add() {
      this.isEditing = false;
      this.record = { ...this.DEFAULT_RECORD };
      this.dialog = true;
    },
    edit(user) {
      this.isEditing = true;
      this.record = { ...user };
      this.dialog = true;
    },
    async remove(id) {
      if (!confirm("คุณต้องการลบรายการนี้หรือไม่?")) return;

      try {
        await axios.delete(`http://localhost:7000/delete-user/${id}`);
        // users จะอัพเดตผ่าน socket.io
      } catch (err) {
        console.error("Error deleting user:", err);
      }
    },
    async save() {
      const payload = {
        email: this.record.email,
        password: this.record.password,
        status: this.record.status,
        dep: this.record.dep,
      };

      try {
        if (this.isEditing) {
          await axios.put(`http://localhost:7000/edit-user/${this.record.id}`, payload);
        } else {
          await axios.post(`http://localhost:7000/insert`, payload);
        }
        this.dialog = false;
        this.record = { ...this.DEFAULT_RECORD };
        // users จะอัพเดตผ่าน socket.io
      } catch (err) {
        console.error("Error saving user:", err);
      }
    },
  },
};
</script>

<style>
.full-screen-content {
  height: 100%;
  padding: 16px;
  box-sizing: border-box;
}
</style>
