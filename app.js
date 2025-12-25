const table = document.getElementById("guestTable");
const form = document.getElementById("guestForm");
const submitBtn = document.getElementById("submitBtn");
const guestIdInput = document.getElementById("guestId");

// ======================
// INSTANCE INFO
// ======================
fetch("/instance-info")
    .then(res => res.json())
    .then(data => {
        document.getElementById("instanceInfo").innerText =
            "Dilayani oleh instance: " + data.instanceId;
    })
    .catch(() => {
        document.getElementById("instanceInfo").innerText =
            "Instance info tidak tersedia";
    });

// ======================
// LOAD DATA
// ======================
function loadGuests() {
    fetch("/api/guests")
        .then(res => res.json())
        .then(data => {
            table.innerHTML = "";

            data.forEach(g => {
                table.innerHTML += `
                    <tr>
                        <td>${g.nama}</td>
                        <td>${g.nik}</td>
                        <td>${g.gender}</td>
                        <td>
                            <button class="edit"
                                onclick="editGuest(${g.id}, '${g.nama}', '${g.nik}', '${g.gender}')">
                                Edit
                            </button>
                            <button class="delete"
                                onclick="deleteGuest(${g.id})">
                                Hapus
                            </button>
                        </td>
                    </tr>
                `;
            });
        });
}

loadGuests();

// ======================
// SUBMIT FORM
// ======================
form.addEventListener("submit", e => {
    e.preventDefault();

    const payload = {
        nama: document.getElementById("nama").value,
        nik: document.getElementById("nik").value,
        gender: document.getElementById("gender").value
    };

    const id = guestIdInput.value;
    const method = id ? "PUT" : "POST";
    const url = id ? `/api/guests/${id}` : "/api/guests";

    fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    }).then(() => {
        form.reset();
        guestIdInput.value = "";
        submitBtn.innerText = "Tambah";
        loadGuests();
    });
});

// ======================
// EDIT & DELETE
// ======================
function editGuest(id, nama, nik, gender) {
    guestIdInput.value = id;
    document.getElementById("nama").value = nama;
    document.getElementById("nik").value = nik;
    document.getElementById("gender").value = gender;
    submitBtn.innerText = "Update";
}

function deleteGuest(id) {
    fetch(`/api/guests/${id}`, { method: "DELETE" })
        .then(() => loadGuests());
}
