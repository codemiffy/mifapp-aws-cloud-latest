const API = "/api/guests";

async function loadGuests() {
    const res = await fetch(API);
    const data = await res.json();

    const table = document.getElementById("guestTable");
    table.innerHTML = "";

    data.forEach(g => {
        table.innerHTML += `
            <tr>
                <td>${g.nama}</td>
                <td>${g.nik}</td>
                <td>${g.gender}</td>
                <td>
                    <button class="edit" onclick="editGuest(${g.id}, '${g.nama}', '${g.nik}', '${g.gender}')">Edit</button>
                    <button class="delete" onclick="deleteGuest(${g.id})">Hapus</button>
                </td>
            </tr>
        `;
    });
}

document.getElementById("guestForm").addEventListener("submit", async (e) => {
    e.preventDefault();

    const id = document.getElementById("guestId").value;
    const nama = document.getElementById("nama").value;
    const nik = document.getElementById("nik").value;
    const gender = document.getElementById("gender").value;

    const payload = { nama, nik, gender };

    if (id) {
        // UPDATE
        await fetch(`${API}/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
    } else {
        // CREATE
        await fetch(API, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
    }

    document.getElementById("guestForm").reset();
    document.getElementById("submitBtn").innerText = "Tambah";
    loadGuests();
});

function editGuest(id, nama, nik, gender) {
    document.getElementById("guestId").value = id;
    document.getElementById("nama").value = nama;
    document.getElementById("nik").value = nik;
    document.getElementById("gender").value = gender;
    document.getElementById("submitBtn").innerText = "Update";
}

async function deleteGuest(id) {
    await fetch(`${API}/${id}`, { method: "DELETE" });
    loadGuests();
}

async function loadInstanceInfo() {
    try {
        const res = await fetch("/api/instance-info");
        const data = await res.json();
        document.getElementById("instanceInfo").innerText =
            "Dilayani oleh instance: " + data.instanceId;
    } catch (err) {
        document.getElementById("instanceInfo").innerText =
            "Instance info tidak tersedia";
    }
}

loadInstanceInfo();


// Load awal
loadGuests();
