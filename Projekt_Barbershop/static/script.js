window.onload = function() {

    uppdateraKundvagn(); 
    uppdateraMeny();

    
    if (document.getElementById('product-list')) hamtaProdukter();
    if (document.getElementById('my-schedule-list')) hamtaMittSchema();
    if (document.getElementById('frisor-booking-list')) hamtaFrisorBokningar();
    if (document.getElementById('prod-select')) laddaAdminProdukter();
    if (document.getElementById('barber-delete-select')) laddaAdminFrisorer();
    if (document.getElementById('admin-booking-list')) hamtaAllaBokningarAdmin();
    if (document.getElementById('services-container')) laddaTjansterOchFrisorer();
    if (document.getElementById('service-select')) laddaAdminTjanster();
    if (document.getElementById('admin-schedule-list')) hamtaAllaSchemanAdmin();



    if (document.getElementById('kund-namn-rubrik')) {
        const epost = localStorage.getItem('inloggad_anvandare');
        if (!epost) {
            window.location.href = "/logga-in";
        } else {
            document.getElementById('kund-namn-rubrik').innerText = localStorage.getItem('anvandar_namn') || epost;
            hamtaKundData(epost);
        }
    }

    if (document.getElementById('frisor-namn')) {
        const roll = localStorage.getItem('anvandar_roll');
        if (roll !== 'frisor') {
            alert("Åtkomst nekad. Endast för inloggade frisörer.");
            window.location.href = "/";
        } else {
            const namn = localStorage.getItem('anvandar_namn');
            const epost = localStorage.getItem('inloggad_anvandare');
            document.getElementById('frisor-namn').innerText = namn || epost || 'Frisör';
        }
    }

    if (document.getElementById('manage-service-form')) {
        const roll = localStorage.getItem('anvandar_roll');
        if (roll !== 'admin') {
            alert("Åtkomst nekad. Endast för administratörer.");
            window.location.href = "/";
        }
    }

    if (document.getElementById('order-summary')) {
        visaKassa();

        const paymentForm = document.getElementById('payment-form');
        if (paymentForm) {
            paymentForm.addEventListener('submit', function(e) {
                e.preventDefault();
                genomforKop();
            });
        }

        const emptyCartBtn = document.getElementById('empty-cart-btn');
        if (emptyCartBtn) {
            emptyCartBtn.addEventListener('click', function() {
                tomVarukorg();
            });
        }

    }


    const bookingForm = document.getElementById('booking-form');
    if (bookingForm) {
        bookingForm.onsubmit = async function(e) {
            e.preventDefault();

            const service = document.querySelector('input[name="service"]:checked');
            const barber = document.querySelector('input[name="barber"]:checked');
            const date = document.getElementById('date').value;
            const time = document.getElementById('selected-time').value;
            const email = document.getElementById('cust-email').value;

            const name = document.getElementById('cust-name').value;
            const phone = document.getElementById('cust-phone').value;

            if (!service || !barber || !date || !time) {
                alert("Vänligen välj tjänst, frisör, datum och tid.");
                return;
            }

            const bokningsData = {
                tjanst_id: service.value,
                frisor_id: barber.value,
                datum: date,
                tid: time,
                epost: email,
                namn: name,
                telefon: phone
            };

            try {
                const response = await fetch('/api/boka', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(bokningsData)
                });
                const result = await response.json();
                alert(`${result.meddelande}\n\nBokad tid: ${date} kl ${time}`);

                if (result.status === "success") {
                    if (localStorage.getItem('inloggad_anvandare')) {
                        window.location.href = "/min-sida";
                    } else {
                        window.location.href = "/";
                    }
                }
            } catch (error) { console.error("Bokningsfel:", error); }
        };
    }
    
    
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.onsubmit = async function(e) {
            e.preventDefault();
            const email = document.getElementById('login-email').value;
            const password = document.getElementById('login-password').value;
            
            try {
                const response = await fetch('/api/logga-in', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ epost: email, losenord: password })
                });
                const result = await response.json();

                if (result.status === "success") {
                    localStorage.setItem('inloggad_anvandare', email);
                    localStorage.setItem('anvandar_roll', result.roll);
                    if (result.namn) localStorage.setItem('anvandar_namn', result.namn);
                                        
                    if (result.roll === 'admin') {
                        window.location.href = "/admin-panel";
                    } else if (result.roll === 'frisor') {
                        window.location.href = "/frisor-panel";
                    } else {
                        window.location.href = "/min-sida"; 
                    }
                } else {
                    alert("Fel: " + result.meddelande);
                    const passField = document.getElementById('login-password');
                    if (passField) {
                        passField.focus();  
                        passField.select(); 
                    }
                }
            } catch (error) { 
                console.error("Login-fel:", error); 
                alert("Kunde inte ansluta till servern.");
            }
        };
    }
    

    const registerForm = document.getElementById('register-form');
    if (registerForm) {
        registerForm.onsubmit = async function(e) {
            e.preventDefault();
            const kundData = {
                fornamn: document.getElementById('reg-fornamn').value,
                efternamn: document.getElementById('reg-efternamn').value,
                telefon: document.getElementById('reg-telefon').value,
                epost: document.getElementById('reg-email').value,
                losenord: document.getElementById('reg-pass').value
            };
            try {
                const response = await fetch('/api/registrera-kund', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(kundData)
                });
                const result = await response.json();
                alert(result.meddelande);
                if (result.status === "success") window.location.href = "/logga-in";
            } catch (error) { console.error("Reg-fel:", error); }
        };
    }
    

    const addBarberForm = document.getElementById('add-barber-form');
    if (addBarberForm) {
        addBarberForm.onsubmit = async function(e) {
            e.preventDefault(); 
            const frisorData = {
                epost: document.getElementById('barber-email').value,
                namn: document.getElementById('barber-name').value,
                losenord: document.getElementById('barber-pass').value,
                is_admin: document.getElementById('is-admin-check').checked ? 1 : 0
            };
            try {
                const response = await fetch('/api/lagg-till-frisor', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(frisorData)
                });
                const result = await response.json();
                alert(result.meddelande);
                if (result.status === "success") {
                    addBarberForm.reset();
                    if (document.getElementById('barber-delete-select')) laddaAdminFrisorer();
                }
            } catch (error) { console.error(error); }
        };
    }


    const addScheduleForm = document.getElementById('add-schedule-form');
    if (addScheduleForm) {
        addScheduleForm.onsubmit = async function(e) {
            e.preventDefault(); 
            const schemaData = {
                epost: localStorage.getItem('inloggad_anvandare'),
                datum: document.getElementById('work-date').value,
                start_tid: document.getElementById('start-time').value,
                slut_tid: document.getElementById('end-time').value
            };
            try {
                const response = await fetch('/api/spara-schema', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(schemaData)
                });
                const result = await response.json();
                alert(result.meddelande);
                if (result.status === "success") {
                    addScheduleForm.reset();
                    hamtaMittSchema();
                }
            } catch (error) { console.error(error); }
        };
    }
};


function loggaUt() {
    localStorage.clear();
    alert("Utloggad.");
    window.location.href = "/";
}

function uppdateraMeny() {
    const roll = localStorage.getItem('anvandar_roll');
    const inloggad = localStorage.getItem('inloggad_anvandare');
    const namn = localStorage.getItem('anvandar_namn'); 
    
    const loginLink = document.getElementById('menu-login-link');
    const adminLink = document.getElementById('menu-admin-link');

    if (inloggad) {
        if (loginLink) {
            if (roll === 'kund') {
                loginLink.innerHTML = `<a href="/min-sida" style="color: #ffd700;">Min sida (${namn})</a>`;
            } else if (roll === 'frisor'){
                loginLink.innerHTML = `<a href="/frisor-panel" style="color: #ffd700;">Frisörpanel (${namn})</a>`;
            }
            else {
                loginLink.innerHTML = `<a href="#" class="logout-link">Logga ut</a>`;
            }
        }
        if (roll === 'admin' && adminLink) adminLink.style.display = 'block';
    }
}


async function hamtaMittSchema() {
    const epost = localStorage.getItem('inloggad_anvandare');
    const lista = document.getElementById('my-schedule-list');
    if (!lista || !epost) return;

    try {
        const response = await fetch(`/api/hamta-schema?epost=${encodeURIComponent(epost)}`);
        const result = await response.json();
        lista.innerHTML = ""; 

        if (result.status === "success") {
            if (result.schema.length === 0) {
                lista.innerHTML = '<tr><td colspan="3">Inga tider inlagda.</td></tr>';
                return;
            }
            result.schema.forEach(pass => {
                lista.innerHTML += `
                    <tr>
                        <td>${pass.datum}</td>
                        <td>${pass.start_tid.substring(0, 5)} - ${pass.slut_tid.substring(0, 5)}</td>
                        <td><button onclick="taBortPass(${pass.schema_id})" class="btn-delete">Ta bort</button></td>
                    </tr>`;
            });
        }
    } catch (error) { console.error(error); }
}

async function taBortPass(id) {
    if (!confirm("Är du säker på att du vill radera detta arbetspass?")) return;
    try {
        const response = await fetch(`/api/ta-bort-schema/${id}`, { method: 'DELETE' });
        const result = await response.json();
        if (result.status === "success") hamtaMittSchema();
    } catch (error) { console.error(error); }
}


function uppdateraKundvagn() {
    let cart = JSON.parse(localStorage.getItem('varukorg')) || [];
    const countElement = document.getElementById('cart-count');
    if (countElement) {
        countElement.innerText = cart.reduce((sum, item) => sum + item.antal, 0);
    }
}

async function hamtaProdukter() {
    try {
        let response = await fetch("/produkter");
        let produkter = await response.json();
        let productList = document.getElementById('product-list');
        if (!productList) return;
        productList.innerHTML = ''; 

        produkter.forEach(p => {
            let bildFilnamn = p.bild_namn || 'Klippning.png';
            let bildSokvag = `/static/${bildFilnamn}`;

            productList.innerHTML += `
                <div class="project-card">
                    <img src="${bildSokvag}" alt="${p.produktnamn}">
                    <h3>${p.produktnamn}</h3>
                    <p>${p.pris} kr</p>
                    <button onclick="kop('${p.produktnamn}', ${p.pris})">Lägg i varukorg</button>
                </div>`;
        });
    } catch (error) { console.error("Fel vid hämtning av produkter:", error); }
}

function kop(namn, pris) {
    let cart = JSON.parse(localStorage.getItem('varukorg')) || [];
    let vara = cart.find(i => i.namn === namn);
    if (vara) {
        vara.antal++;
    } else {
        cart.push({ namn, pris, antal: 1 });
    }
    localStorage.setItem('varukorg', JSON.stringify(cart));
    uppdateraKundvagn();
}

function minskaAntal(namn) {
    let cart = JSON.parse(localStorage.getItem('varukorg')) || [];
    let index = cart.findIndex(i => i.namn === namn);
    if (index !== -1) {
        if (cart[index].antal > 1) {
            cart[index].antal--;
        } else {
            cart.splice(index, 1);
        }
    }
    localStorage.setItem('varukorg', JSON.stringify(cart));
    visaKassa();
    uppdateraKundvagn();
}

function tomVarukorg() {
    localStorage.removeItem('varukorg');
    visaKassa();
    uppdateraKundvagn();
}


function visaKassa() {
    let cart = JSON.parse(localStorage.getItem('varukorg')) || [];
    let listElement = document.getElementById('cart-items-list');
    let totalElement = document.getElementById('total-price');
    let displayCount = document.getElementById('display-count');
    
    if (!listElement) return;
    listElement.innerHTML = ''; 
    let totalSumma = 0;
    let totaltAntal = 0;

    cart.forEach(item => {
        let radSumma = item.pris * item.antal;
        totalSumma += radSumma;
        totaltAntal += item.antal;
        listElement.innerHTML += `
            <li style="display: flex; justify-content: space-between; align-items: center; padding: 10px; border-bottom: 1px solid #eee;">
                <span>${item.namn} (${item.antal} st)</span>
                <div>
                    <button onclick="minskaAntal('${item.namn}')" style="padding: 2px 8px;">-</button>
                    <button onclick="kop('${item.namn}', ${item.pris}); visaKassa();" style="padding: 2px 8px;">+</button>
                    <span style="margin-left: 15px; font-weight: bold;">${radSumma} kr</span>
                </div>
            </li>`;
    });

    if (totalElement) {
        totalElement.innerText = totalSumma;

    }    if (displayCount) displayCount.innerText = totaltAntal;
}


async function genomforKop() {
    let cart = JSON.parse(localStorage.getItem('varukorg')) || [];
    if (cart.length === 0) {
        alert("Varukorgen är tom!");
        return;
    }
    
    const inloggadEpost = localStorage.getItem('inloggad_anvandare');

    try {
        
        const response = await fetch('/api/genomfor-kop', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                cart: cart,
                epost: inloggadEpost
            })
        });
        
        const result = await response.json();
        if (result.status === "success") {
            alert(result.meddelande);
            tomVarukorg(); 
            window.location.href = "/"; 
        } else {
            alert("Köpet misslyckades: " + result.meddelande);
        }
    } catch (error) {
        console.error("Fel vid utcheckning:", error);
        alert("Ett fel uppstod när vi försökte nå servern. Försök igen.");
    }
}



function selectTime(button) {
    document.querySelectorAll('.time-btn').forEach(b => {
        b.style.backgroundColor = 'transparent';
        b.style.color = '#051b2b';
    });
    button.style.backgroundColor = '#ffd700';
    button.style.color = '#051b2b';
    const hiddenInput = document.getElementById('selected-time');
    if (hiddenInput) hiddenInput.value = button.innerText;
}


async function hamtaKundData(epost) {
    try {
        const response = await fetch(`/api/kund-data?epost=${encodeURIComponent(epost)}`);
        const data = await response.json();

        if (data.status === "success") {
            const poangElement = document.getElementById('bonus-poang');
            if (poangElement) poangElement.innerText = data.poang || 0;

            
            const bokningsLista = document.getElementById('mina-bokningar-lista');
            if (bokningsLista) {
                if (data.bokningar.length === 0) {
                    bokningsLista.innerHTML = "<p>Du har inga inbokade tider.</p>";
                } else {
                    bokningsLista.innerHTML = data.bokningar.map(b => `
                        <div class="history-item" style="border-bottom: 1px solid #eee; padding: 10px 0; display: flex; justify-content: space-between; align-items: center;">
                            <div>
                                <strong>${b.datum} kl ${b.tid}</strong> - ${b.tjanst} <br>
                                <span style="font-size: 0.85rem; color: #666;">Frisör: ${b.frisor}</span>
                            </div>
                            <button onclick="avbokaTid(${b.booking_id})" class="btn-delete" style="padding: 6px 12px; font-size: 0.85rem; background-color: #ff4d4d; color: white; border: none; border-radius: 4px; cursor: pointer;">
                                Avboka
                            </button>
                        </div>
                    `).join('');
                }
            }

            const orderLista = document.getElementById('mina-kop-lista');
            if (orderLista) {
                if (data.order_historik.length === 0) {
                    orderLista.innerHTML = "<p>Du har inte köpt några produkter ännu.</p>";
                } else {
                    orderLista.innerHTML = data.order_historik.map(o => `
                        <div class="history-item" style="border-bottom: 1px solid #eee; padding: 10px 0; display: flex; justify-content: space-between;">
                            <span>${o.datum}: <strong>${o.produkt_namn}</strong> (${o.antal} st)</span>
                            <span>${o.pris_vid_kop * o.antal} kr</span>
                        </div>
                    `).join('');
                }
            }
        }
    } catch (error) { console.error("Kunde inte hämta kunddata:", error); }
}

async function avbokaTid(id) {
    if (!confirm("Är du säker på att du vill avboka denna tid?")) return;
    try {
        const response = await fetch(`/api/avboka/${id}`, { method: 'DELETE' });
        const result = await response.json();

        if (result.status === "success"){
            if (localStorage.getItem('anvandar_roll') === 'admin') {
                alert("Bokningen har raderats från systemet.");
            } 
            else {
                alert(result.meddelande); 
            }

            location.reload();

        }
    else{
        alert(result.meddelande);
    }
    } catch (error) { console.error("Kunde inte avboka:", error); }
}


async function laddaAdminProdukter() {
    const selectBox = document.getElementById('prod-select');
    if (!selectBox) return; 

    try {
        const response = await fetch("/produkter");
        const produkter = await response.json();
        
        selectBox.innerHTML = '<option value="new">--Skapa ny produkt --</option>';
        produkter.forEach(p => {
            selectBox.innerHTML += `<option value="${p.produktnamn}">${p.produktnamn} (Nuvarande saldo: ${p.Lager_saldo} st)</option>`;
        });
    } catch (error) { console.error("Kunde inte ladda produkter:", error); }
}

const prodSelect = document.getElementById('prod-select');
if (prodSelect) 
    {
    prodSelect.addEventListener('change', async function() {
        const isNew = this.value === 'new';
    
        document.getElementById('new-prod-name-group').style.display = 'block';
        document.getElementById('new-prod-price-group').style.display = 'block';

        if (!isNew) {
            try {
                const response = await fetch("/produkter");
                const produkter = await response.json();
                const p = produkter.find(prod => prod.produktnamn === this.value);
        
                if (p) {
                    document.getElementById('prod-name').value = p.produktnamn;
                    document.getElementById('prod-price').value = p.pris;
                    document.getElementById('prod-stock-add').value = p.Lager_saldo;
                    document.getElementById('prod-submit-btn').innerText = 'Spara ändringar';
                }
            } catch (e) { console.error("Kunde inte hämta produktdata", e); }
        } else {
            document.getElementById('prod-name').value = '';
            document.getElementById('prod-price').value = '';
            document.getElementById('prod-stock-add').value = '';
            document.getElementById('prod-submit-btn').innerText = 'Spara ny produkt';
    }

    

    const deleteBtn = document.getElementById('prod-delete-btn');
    if (deleteBtn) deleteBtn.style.display = isNew ? 'none' : 'block';
    });
}


const manageProductForm = document.getElementById('manage-product-form');
    if (manageProductForm) {
        manageProductForm.onsubmit = async function(e) {
        e.preventDefault();
        const selectValue = document.getElementById('prod-select').value;
        const isNew = selectValue === 'new';

        const formData = new FormData();
        
        if (isNew) {
            formData.append('produktnamn', document.getElementById('prod-name').value);
        } else {
            formData.append('nytt_namn', document.getElementById('prod-name').value);
        }
        
        formData.append('pris', document.getElementById('prod-price').value);
        formData.append('lager_saldo', document.getElementById('prod-stock-add').value);
    
        
        const url = isNew ? '/api/skapa-produkt' : `/api/uppdatera-produkt/${encodeURIComponent(selectValue)}`;
        const method = isNew ? 'POST' : 'PUT';

        try {
            const response = await fetch(url, { 
                method: method, 
                body: formData 
            });
            const result = await response.json();
            alert(result.meddelande);
            if (result.status === "success") {
                location.reload();
            }
        } catch (error) { console.error(error); }
    };
}

const decreaseBtn = document.getElementById('prod-decrease-btn');
if (decreaseBtn) {
    decreaseBtn.addEventListener('click', async function() {
        const selectValue = document.getElementById('prod-select').value;
        const antal = document.getElementById('prod-stock-add').value;
        
        if (selectValue === 'new' || !antal || antal <= 0) {
            alert("Du måste välja en produkt och skriva in hur många du vill dra av.");
            return;
        }

        try {
            const response = await fetch('/api/uppdatera-lager', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ produktnamn: selectValue, antal: -Math.abs(parseInt(antal)) })
            });
            const result = await response.json();
            
            alert(result.status === "success" ? "Lagret har minskats!" : result.meddelande);
            
            if (result.status === "success") {
                manageProductForm.reset();
                document.getElementById('prod-select').value = 'new';
                prodSelect.dispatchEvent(new Event('change'));
                laddaAdminProdukter(); 
            }
        } catch (error) { console.error("Fel vid minskning:", error); }
    });
}

const deleteBtn = document.getElementById('prod-delete-btn');
if (deleteBtn) {
    deleteBtn.addEventListener('click', async function() {
        const selectValue = document.getElementById('prod-select').value;
        if (selectValue === 'new') return;
        if (!confirm(`Är du helt säker på att du vill radera ${selectValue} från butiken?`)) return;

        try {
            const response = await fetch(`/api/ta-bort-produkt/${encodeURIComponent(selectValue)}`, { method: 'DELETE' });
            const result = await response.json();
            alert(result.meddelande);
            if (result.status === "success") {
                document.getElementById('prod-select').value = 'new';
                prodSelect.dispatchEvent(new Event('change'));
                laddaAdminProdukter(); 
            }
        } catch (error) { console.error("Fel vid radering:", error); }
    });
}



async function hamtaFrisorBokningar() {
    const epost = localStorage.getItem('inloggad_anvandare');
    const lista = document.getElementById('frisor-booking-list');
    if (!lista || !epost) return;

    try {
        const response = await fetch(`/api/frisor-bokningar?epost=${encodeURIComponent(epost)}`);
        const result = await response.json();
        
        if (result.status === "success") {
            lista.innerHTML = "";

            if (result.bokningar.length === 0) {
                lista.innerHTML = '<tr><td colspan="4" style="text-align:center;">Inga inbokade kunder ännu.</td></tr>';
                return;
            }

            result.bokningar.forEach(b => {
                lista.innerHTML += `
                    <tr>
                        <td style="font-weight: bold;">${b.datum} kl ${b.start_tid} - ${b.slut_tid}</td>
                        <td>
                            <strong>${b.kund_namn}</strong><br>
                            <span style="font-size: 0.85rem; color: #666;"> ${b.telefon || 'Saknas'}</span>
                        </td>
                        <td>${b.tjanst_namn || 'Standardbehandling'}</td>
                        <td>
                            <button onclick="frisorAvbokaTid(${b.booking_id})" class="btn-delete">
                                Avboka kund
                            </button>
                        </td>
                    </tr>`;
            });
        } else {
            lista.innerHTML = `<tr><td colspan="4" style="color:red; text-align:center; font-weight:bold;">Databasfel: ${result.meddelande}</td></tr>`;
        }
    } catch (error) { 
        console.error("Fel vid hämtning av frisörbokningar:", error); 
    }
}

async function frisorAvbokaTid(id) {
    
    if (!confirm("Är du säker på att du vill avboka den här kundens tid?")) return;
    
    try {
        const response = await fetch(`/api/avboka/${id}`, { method: 'DELETE' });
        const result = await response.json();
        
        if (result.status === "success") {
            alert("Kundens bokning har avbokats och tagits bort från ditt schema.");
            hamtaFrisorBokningar(); 
        }
        else{
            alert(result.meddelande);
        }
    } catch (error) { 
        console.error("Kunde inte avboka:", error); 
    }
}

async function uppdateraTider() {
    const service = document.querySelector('input[name="service"]:checked');
    const barber = document.querySelector('input[name="barber"]:checked');
    const date = document.getElementById('date').value;
    const timeSelect = document.getElementById('selected-time'); 
    
    if (timeSelect) {
        timeSelect.innerHTML = '<option value="">Laddar...</option>';
    }

    if (!service || !barber || !date) {
        if (timeSelect) timeSelect.innerHTML = '<option value="">Välj tjänst, frisör och datum först...</option>';
        return; 
    }

    try {
        const response = await fetch(`/api/lediga-tider?frisor_id=${barber.value}&datum=${date}&tjanst_id=${service.value}`);
        const result = await response.json();

        if (result.status === "success") {
            timeSelect.innerHTML = '<option value="">-- Välj en tid --</option>'; 

            if (result.lediga_tider.length === 0) {
                timeSelect.innerHTML = '<option value="">Tyvärr, inga lediga tider. Prova en annan dag.</option>';
            } else {
                // Nu loopar vi bara ut tiderna utan att kontrollera klockan
                result.lediga_tider.forEach(tid => {
                    timeSelect.innerHTML += `<option value="${tid}">${tid}</option>`;
                });
            }

        } else {
            timeSelect.innerHTML = '<option value="">Kunde inte hämta tiderna.</option>';
        }
        
    } catch (error) {
        console.error("Fel vid hämtning av tider:", error);
        if (timeSelect) timeSelect.innerHTML = '<option value="">Ett nätverksfel uppstod.</option>';
    }
}



async function laddaAdminFrisorer() {
    const selectBox = document.getElementById('barber-delete-select');
    if (!selectBox) return;

    try {
        const response = await fetch("/api/frisorer");
        const result = await response.json();
        
        if (result.status === "success") {
            selectBox.innerHTML = '<option value="">-- Välj frisör att ta bort --</option>';
            result.frisorer.forEach(f => {
                selectBox.innerHTML += `<option value="${f.frisor_id}">${f.namn} (${f.epost})</option>`;
            });
        }
    } catch (error) { 
        console.error("Kunde inte ladda frisörer:", error); 
    }
}

const deleteBarberForm = document.getElementById('delete-barber-form');
if (deleteBarberForm) {
    deleteBarberForm.onsubmit = async function(e) {
        e.preventDefault();
        
        const frisorId = document.getElementById('barber-delete-select').value;
        if (!frisorId) {
            alert("Välj en frisör i listan först.");
            return;
        }

        if (!confirm("Är du helt säker på att du vill ta bort denna frisör? Denna personens schema och framtida inbokade tider kommer också att raderas!")) return;

        try {
            const response = await fetch(`/api/ta-bort-frisor/${frisorId}`, { method: 'DELETE' });
            const result = await response.json();
            
            alert(result.meddelande);
            
            if (result.status === "success") {
                laddaAdminFrisorer(); 
            }
        } catch (error) { 
            console.error("Fel vid radering av frisör:", error); 
        }
    };
}

async function hamtaAllaBokningarAdmin() {
    const lista = document.getElementById('admin-booking-list');
    if (!lista) return;

    try {
        const response = await fetch('/api/admin/bokningar');
        const result = await response.json();
        
        if (result.status === "success") {
            lista.innerHTML = "";

            if (result.bokningar.length === 0) {
                lista.innerHTML = '<tr><td colspan="5" style="text-align:center;">Inga bokningar hittades.</td></tr>';
                return;
            }

            result.bokningar.forEach(b => {
                lista.innerHTML += `
                    <tr>
                        <td>${b.datum_tid} - ${b.slut_tid}</td>
                        <td>
                            <strong>${b.kund_info}</strong><br>
                            <span style="font-size: 0.85rem; color: #666;"> ${b.telefon || 'Saknas'}</span>
                        </td>
                        <td><span style="background:#051b2b; color:white; padding:2px 8px; border-radius:4px; font-size:0.8rem;">${b.frisor_namn}</span></td>
                        <td>${b.tjanst_namn}</td>
                        <td>
                            <button onclick="avbokaTid(${b.boknings_id})" class="btn-delete">
                                Avboka
                            </button>
                        </td>
                    </tr>`;
            });
        }
    } catch (error) {
        console.error("Fel vid hämtning av admin-bokningar:", error);
    }
}

async function laddaTjansterOchFrisorer() {
    try {
        const resTjanster = await fetch('/api/tjanster');
        const dataTjanster = await resTjanster.json();
        const containerT = document.getElementById('services-container');
        
        if (dataTjanster.status === 'success') {
            containerT.innerHTML = dataTjanster.tjanster.map(t => `
                <label class="service-option">
                    <input type="radio" name="service" value="${t.tjanst_id}" onchange="uppdateraTider()" required>
                    <div class="service-card">
                        <span>
                            ${t.namn}
                            <span style="display: block; font-size: 0.85rem; color: #666; font-weight: normal; margin-top: 4px;">
                                ⏱ ${t.tidsatgang} min
                            </span>
                        </span>
                        <span class="price">${t.pris}kr</span>
                    </div>
                </label>
            `).join('');
        }
    } catch (error) { console.error("Kunde inte hämta tjänster:", error); }


    try {
        const resFrisorer = await fetch('/api/frisorer');
        const dataFrisorer = await resFrisorer.json();
        const containerF = document.getElementById('barbers-container');
        
        if (dataFrisorer.status === 'success') {
            const endastFrisorer = dataFrisorer.frisorer.filter(f => f.is_admin === 0);

            containerF.innerHTML = endastFrisorer.map(f => `
                <label class="service-option">
                    <input type="radio" name="barber" value="${f.frisor_id}" onchange="uppdateraTider()" required>
                    <div class="service-card">
                        <span>${f.namn}</span>
                    </div>
                </label>
            `).join('');
        }
    } catch (error) { console.error("Kunde inte hämta frisörer:", error); }
}



async function laddaAdminTjanster() {
    const selectBox = document.getElementById('service-select');
    if (!selectBox) return;

    try {
        const response = await fetch("/api/tjanster");
        const result = await response.json();
        
        selectBox.innerHTML = '<option value="new">-- Skapa ny tjänst --</option>';
        if (result.status === "success") {
            result.tjanster.forEach(t => {
                selectBox.innerHTML += `<option value="${t.tjanst_id}">${t.namn} (${t.pris} kr, ${t.tidsatgang} min)</option>`;
            });
        }
    } catch (error) { console.error("Kunde inte ladda tjänster:", error); }
}

const serviceSelect = document.getElementById('service-select');
if (serviceSelect) {
    serviceSelect.addEventListener('change', function() {
        const isNew = this.value === 'new';
        
        document.getElementById('new-service-name-group').style.display = isNew ? 'block' : 'none';
        document.getElementById('new-service-price-group').style.display = isNew ? 'block' : 'none';
        document.getElementById('new-service-time-group').style.display = isNew ? 'block' : 'none';
        document.getElementById('new-service-desc-group').style.display = isNew ? 'block' : 'none';
        
        document.getElementById('service-name').required = isNew;
        document.getElementById('service-price').required = isNew;
        document.getElementById('service-time').required = isNew;
        
        document.getElementById('service-submit-btn').style.display = isNew ? 'block' : 'none';
        const deleteBtn = document.getElementById('service-delete-btn');
        if (deleteBtn) deleteBtn.style.display = isNew ? 'none' : 'block';
    });
}

const manageServiceForm = document.getElementById('manage-service-form');
if (manageServiceForm) {
    manageServiceForm.onsubmit = async function(e) {
        e.preventDefault();
        const selectValue = document.getElementById('service-select').value;
        
        if (selectValue === 'new') {
            const nyTjanst = {
                namn: document.getElementById('service-name').value,
                pris: parseFloat(document.getElementById('service-price').value),
                tidsatgang: parseInt(document.getElementById('service-time').value),
                beskrivning: document.getElementById('service-desc').value
            };

            try {
                const response = await fetch('/api/skapa-tjanst', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(nyTjanst)
                });
                const result = await response.json();
                alert(result.meddelande);
                if (result.status === "success") {
                    manageServiceForm.reset();
                    laddaAdminTjanster(); 
                }
            } catch (error) { console.error(error); }
        }
    };
}

const serviceDeleteBtn = document.getElementById('service-delete-btn');
if (serviceDeleteBtn) {
    serviceDeleteBtn.addEventListener('click', async function() {
        const tjanstId = document.getElementById('service-select').value;
        if (tjanstId === 'new') return; 
        
        if (!confirm("Är du helt säker på att du vill radera denna tjänst från systemet?")) return;

        try {
            const response = await fetch(`/api/ta-bort-tjanst/${tjanstId}`, { method: 'DELETE' });
            const result = await response.json();
            
            alert(result.meddelande);
            if (result.status === "success") {
                document.getElementById('service-select').value = 'new';
                serviceSelect.dispatchEvent(new Event('change')); 
                laddaAdminTjanster(); 
            }
        } catch (error) { console.error("Fel vid radering av tjänst:", error); }
    });
}

async function raderaMittKonto() {
    const epost = localStorage.getItem('inloggad_anvandare');
    if (!epost) return;
    const bekräfta = confirm(" VARNING! Är du helt säker på att du vill radera ditt konto? \n\nAlla dina bonuspoäng och framtida bokningar kommer att försvinna permanent. Detta kan INTE ångras.");
    
    if (bekräfta) {
        try {
            const response = await fetch(`/api/radera-konto/${encodeURIComponent(epost)}`, {
                method: 'DELETE'
            });
            const result = await response.json();

            if (result.status === "success") {
                alert(result.meddelande);
                loggaUt(); 
            } else {
                alert("Ett fel uppstod: " + result.meddelande);
            }
        } catch (error) {
            console.error("Fel vid radering av konto:", error);
            alert("Kunde inte nå servern. Försök igen senare.");
        }
    }
}



async function hamtaAllaSchemanAdmin() {
    const lista = document.getElementById('admin-schedule-list');
    if (!lista) return;

    try {
        const response = await fetch('/api/admin/alla-scheman');
        const result = await response.json();
        
        if (result.status === "success") {
            lista.innerHTML = "";

            if (result.schema.length === 0) {
                lista.innerHTML = '<tr><td colspan="3" style="text-align:center;">Inga arbetspass inlagda ännu.</td></tr>';
                return;
            }

            result.schema.forEach(pass => {
                lista.innerHTML += `
                    <tr>
                        <td><strong>${pass.datum}</strong></td>
                        <td><span style="background:#f0f2f5; padding:2px 8px; border-radius:4px;">${pass.namn}</span></td>
                        <td>${pass.start_tid} - ${pass.slut_tid}</td>
                    </tr>`;
            });
        } else {
            lista.innerHTML = `<tr><td colspan="3" style="color:red; text-align:center;">Kunde inte ladda schemat: ${result.meddelande}</td></tr>`;
        }
    } catch (error) {
        console.error("Fel vid hämtning av personalens schema:", error);
        lista.innerHTML = '<tr><td colspan="3" style="text-align:center; color:red;">Ett nätverksfel uppstod.</td></tr>';
    }
}
document.addEventListener('click', function(e) {
    if (e.target && e.target.classList.contains('logout-link')) {
        e.preventDefault(); 
        loggaUt();          
    }
});


