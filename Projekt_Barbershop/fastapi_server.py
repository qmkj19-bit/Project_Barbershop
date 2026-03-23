from fastapi import FastAPI, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import pymysql
import pymysql.cursors
import datetime


app = FastAPI()

app.mount("/static", StaticFiles(directory="static"), name="static")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_methods=["*"],
    allow_headers=["*"],
)

def get_db_connection():
    return pymysql.connect(
        host='trollhattan-cutz-db.mysql.database.azure.com',
        port=3306,
        user='Baraberacutz',
        password='Cabdiqani!Dylan!',
        database='barbershop_db',
        cursorclass=pymysql.cursors.DictCursor,
        ssl={'ssl': {}} 
    )


@app.get("/")
async def index(): return FileResponse("template/index.html")

@app.get("/produkter-sida")
async def produkter_sida(): return FileResponse("template/Produkter.html")

@app.get("/kassa-sida")
async def kassa_sida(): return FileResponse("template/Kassa.html")

@app.get("/om-oss-sida")
async def read_om_oss(): return FileResponse("template/OmOss.html")

@app.get("/bokning")
async def bokning_sida(): return FileResponse("template/bokning.html")

@app.get("/logga-in")
async def visa_logga_in_sida(): return FileResponse("template/LoggaIn.html")

@app.get("/registrera")
async def visa_registrera_sida(): return FileResponse("template/Registrera.html")

@app.get("/admin-panel")
async def visa_admin_panel(): return FileResponse("template/AdminPanel.html")

@app.get("/frisor-panel")
async def visa_frisor_panel(): return FileResponse("template/FrisorSchema.html")

@app.get("/Kontakta")
async def visa_kontakta_sida(): return FileResponse("template/Kontakta.html")

@app.get("/min-sida")
async def visa_min_sida(): return FileResponse("template/MinSida.html")


@app.post("/api/registrera-kund")
async def registrera_kund(kund: dict):
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT kund_id, losenord FROM kunder WHERE epost = %s", (kund.get('epost'),))
            existerande = cursor.fetchone()

            if existerande:
                if existerande['losenord'] == '!GAST!':
                    sql = "UPDATE kunder SET fornamn = %s, efternamn = %s, telefon = %s, losenord = %s WHERE epost = %s"
                    cursor.execute(sql, (kund.get('fornamn'), kund.get('efternamn'), kund.get('telefon'), kund.get('losenord'), kund.get('epost')))
                else:
                    return {"status": "error", "meddelande": "En användare med den e-postadressen finns redan."}
            else:
                sql = "INSERT INTO kunder (epost, fornamn, efternamn, telefon, losenord, bonuspoang) VALUES (%s, %s, %s, %s, %s, 0)"
                cursor.execute(sql, (kund.get('epost'), kund.get('fornamn'), kund.get('efternamn'), kund.get('telefon'), kund.get('losenord')))
        
        connection.commit()
        return {"status": "success", "meddelande": "Välkommen! Ditt konto är nu skapat."}
    except Exception as e:
        if connection: connection.rollback()
        return {"status": "error", "meddelande": str(e)}
    finally:
        if connection: connection.close()


@app.post("/api/logga-in")
async def logga_in(data: dict):
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT * FROM kunder WHERE epost = %s AND losenord = %s", (data.get('epost'), data.get('losenord')))
            user = cursor.fetchone()
            if user:
                return {"status": "success", "roll": "kund", "namn": user.get('fornamn', 'Kund'), "meddelande": "Välkommen till din sida!"}
            
            cursor.execute("SELECT * FROM frisorer WHERE epost = %s AND losenord = %s", (data.get('epost'), data.get('losenord')))
            frisor = cursor.fetchone()
            if frisor:
                roll = "admin" if frisor.get('is_admin') == 1 else "frisor"
                return {"status": "success", "roll": roll, "namn": frisor.get('namn'), "meddelande": "Inloggad!"}
                
            return {"status": "error", "meddelande": "Fel e-post eller lösenord."}
    finally:
        connection.close()

@app.get("/api/kund-data")
async def hamta_kund_data(epost: str):
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT kund_id, bonuspoang FROM kunder WHERE epost = %s", (epost,))
            kund = cursor.fetchone()
            if not kund: return {"status": "error", "meddelande": "Kund hittades inte."}
            
            cursor.execute("""
                SELECT b.boknings_id AS booking_id, b.start_tid, b.slut_tid, f.namn AS frisor, t.namn AS tjanst 
                FROM bokningar b
                JOIN frisorer f ON b.frisor_id = f.frisor_id
                JOIN tjanster t ON b.tjanst_id = t.tjanst_id
                WHERE b.kund_id = %s 
                ORDER BY b.start_tid DESC
            """, (kund['kund_id'],))
            bokningar = cursor.fetchall()
            
            for b in bokningar: 
                b['datum'] = b['start_tid'].strftime("%Y-%m-%d")
                b['tid'] = b['start_tid'].strftime("%H:%M")
                b['slut_tid'] = b['slut_tid'].strftime("%H:%M")

            cursor.execute("""
                SELECT produkt_namn, antal, pris_vid_kop, datum 
                FROM order_historik 
                WHERE kund_id = %s 
                ORDER BY datum DESC
            """, (kund['kund_id'],))
            order_historik = cursor.fetchall()
            
            for o in order_historik:
                o['datum'] = o['datum'].strftime("%Y-%m-%d %H:%M")

            return {
                "status": "success", 
                "poang": kund['bonuspoang'], 
                "bokningar": bokningar,
                "order_historik": order_historik  
            }
    except Exception as e:
        return {"status": "error", "meddelande": str(e)}
    finally:
        connection.close()

@app.delete("/api/radera-konto/{epost}")
async def radera_konto(epost: str):
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT kund_id FROM kunder WHERE epost = %s", (epost,))
            kund = cursor.fetchone()
            
            if not kund:
                return {"status": "error", "meddelande": "Hittade inte kontot i systemet."}
            
            kund_id = kund['kund_id']

            cursor.execute("DELETE FROM bokningar WHERE kund_id = %s", (kund_id,))
            
            cursor.execute("DELETE FROM kunder WHERE epost = %s", (epost,))
            
        connection.commit()
        return {"status": "success", "meddelande": "Ditt konto och all tillhörande data har raderats permanent."}
    except Exception as e:
        if connection: connection.rollback()
        return {"status": "error", "meddelande": "Kunde inte radera kontot: " + str(e)}
    finally:
        if connection: connection.close()


@app.get("/api/tjanster")
async def hamta_alla_tjanster():
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT tjanst_id, namn, pris, tidsatgang FROM tjanster")
            return {"status": "success", "tjanster": cursor.fetchall()}
    except Exception as e:
        return {"status": "error", "meddelande": str(e)}
    finally:
        connection.close()

@app.post("/api/skapa-tjanst")
async def skapa_tjanst(data: dict):
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            sql = """INSERT INTO tjanster (namn, pris, tidsatgang, beskrivning) 
                     VALUES (%s, %s, %s, %s)"""
            cursor.execute(sql, (
                data.get('namn'), 
                data.get('pris'), 
                data.get('tidsatgang'), 
                data.get('beskrivning', '') 
            ))
        connection.commit()
        return {"status": "success", "meddelande": f"Tjänsten {data.get('namn')} har lagts till!"}
    except Exception as e:
        connection.rollback()
        return {"status": "error", "meddelande": "Kunde inte skapa tjänst: " + str(e)}
    finally:
        connection.close()


@app.delete("/api/ta-bort-tjanst/{tjanst_id}")
async def ta_bort_tjanst(tjanst_id: int):
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("DELETE FROM tjanster WHERE tjanst_id = %s", (tjanst_id,))
        connection.commit()
        return {"status": "success", "meddelande": "Tjänsten har raderats från systemet."}
    except Exception as e:
        connection.rollback()
        return {"status": "error", "meddelande": "Kunde inte ta bort tjänst: " + str(e)}
    finally:
        connection.close()


@app.get("/api/lediga-tider")
async def hamta_lediga_tider(frisor_id: int, datum: str, tjanst_id: int):
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT tidsatgang FROM tjanster WHERE tjanst_id = %s", (tjanst_id,))
            tjanst = cursor.fetchone()
            varaktighet = tjanst['tidsatgang'] if tjanst else 60

            cursor.execute("SELECT start_tid, slut_tid FROM frisor_schema WHERE frisor_id = %s AND datum = %s", (frisor_id, datum))
            schema = cursor.fetchall()

            cursor.execute("SELECT start_tid, slut_tid FROM bokningar WHERE frisor_id = %s AND DATE(start_tid) = %s", (frisor_id, datum))
            bokningar = cursor.fetchall()
            
            alla_lediga_tider = []
            
            for passet in schema:
                start_sek = passet['start_tid'].total_seconds()
                slut_sek = passet['slut_tid'].total_seconds()
                nu_sek = start_sek
                
                while nu_sek + (varaktighet * 60) <= slut_sek: 
                    kandidat_start = nu_sek
                    kandidat_slut = nu_sek + (varaktighet * 60)
                    
                        
                    krock = False
                    
                    for b in bokningar:
                        b_start = b['start_tid'].hour * 3600 + b['start_tid'].minute * 60
                        b_slut = b['slut_tid'].hour * 3600 + b['slut_tid'].minute * 60
                        if kandidat_start < b_slut and kandidat_slut > b_start:
                            krock = True
                            break
                    
                    if not krock:
                        timmar = int(kandidat_start // 3600)
                        minuter = int((kandidat_start % 3600) // 60)
                        alla_lediga_tider.append(f"{timmar:02d}:{minuter:02d}")
                        
                    nu_sek += 600 
            
            unika_tider = sorted(list(set(alla_lediga_tider)))
            return {"status": "success", "lediga_tider": unika_tider}
    except Exception as e:
        return {"status": "error", "meddelande": str(e)}
    finally:
        connection.close()


@app.post("/api/boka")
async def boka_tid(data: dict):
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT tidsatgang FROM tjanster WHERE tjanst_id = %s", (data['tjanst_id'],))
            tjanst = cursor.fetchone()
            varaktighet = tjanst['tidsatgang'] if tjanst else 60 

            start_str = f"{data['datum']} {data['tid']}:00"
            start_dt = datetime.datetime.strptime(start_str, "%Y-%m-%d %H:%M:%S")
            slut_dt = start_dt + datetime.timedelta(minutes=varaktighet)

            cursor.execute("SELECT kund_id FROM kunder WHERE epost = %s", (data['epost'],))
            kund = cursor.fetchone()

            if kund:
                kund_id = kund['kund_id']
                cursor.execute("UPDATE kunder SET bonuspoang = bonuspoang + 10 WHERE kund_id = %s", (kund_id,))
                meddelande = "Din bokning är bekräftad! Du har fått 10 bonuspoäng in på ditt konto."
            else:
                full_name = data.get('namn', 'Gäst')
                namn_delar = full_name.split(' ', 1)
                fornamn = namn_delar[0]
                efternamn = namn_delar[1] if len(namn_delar) > 1 else ""
                telefon = data.get('telefon', 'Saknas')

                cursor.execute("""
                    INSERT INTO kunder (epost, fornamn, efternamn, telefon, losenord, bonuspoang) 
                    VALUES (%s, %s, %s, %s, %s, 0)
                """, (data['epost'], fornamn, efternamn, telefon, '!GAST!'))
                
                kund_id = cursor.lastrowid 
                meddelande = "Din bokning är bekräftad! Tips: Skapa ett konto till nästa gång för att samla bonuspoäng."

            sql = """INSERT INTO bokningar (start_tid, slut_tid, kund_id, frisor_id, tjanst_id) 
                     VALUES (%s, %s, %s, %s, %s)"""
            cursor.execute(sql, (start_dt, slut_dt, kund_id, data['frisor_id'], data['tjanst_id']))

        connection.commit()
        return {"status": "success", "meddelande": meddelande}
    except Exception as e:
        if connection: connection.rollback()
        return {"status": "error", "meddelande": str(e)}
    finally:
        if connection: connection.close()

@app.get("/api/frisor-bokningar")
async def frisor_bokningar(epost: str):
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT frisor_id FROM frisorer WHERE epost = %s", (epost,))
            frisor = cursor.fetchone()
            if not frisor: return {"status": "error", "meddelande": "Hittade inte frisören."}
            
            cursor.execute("""
                SELECT b.boknings_id AS booking_id, b.start_tid, b.slut_tid, 
                       k.fornamn, k.efternamn, k.telefon, 
                       t.namn as tjanst_namn
                FROM bokningar b
                LEFT JOIN kunder k ON b.kund_id = k.kund_id
                LEFT JOIN tjanster t ON b.tjanst_id = t.tjanst_id
                WHERE b.frisor_id = %s
                ORDER BY b.start_tid DESC
            """, (frisor['frisor_id'],))
            bokningar = cursor.fetchall()
            
            for b in bokningar:
                dt = b['start_tid']
                b['datum'] = dt.strftime("%Y-%m-%d")
                b['start_tid'] = dt.strftime("%H:%M")
                b['kund_namn'] = f"{b['fornamn']} {b['efternamn']}" if b['fornamn'] else "Gäst"
                b['slut_tid'] = b['slut_tid'].strftime("%H:%M")
                
            return {"status": "success", "bokningar": bokningar}
    except Exception as e:
        return {"status": "error", "meddelande": str(e)}
    finally:
        connection.close()

@app.delete("/api/avboka/{booking_id}")
async def avboka(booking_id: int):
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT kund_id FROM bokningar WHERE boknings_id = %s", (booking_id,))
            result = cursor.fetchone()
            
            if result and result['kund_id']:
                cursor.execute("UPDATE kunder SET bonuspoang = GREATEST(0, bonuspoang - 10) WHERE kund_id = %s", (result['kund_id'],))
            
            cursor.execute("DELETE FROM bokningar WHERE boknings_id = %s", (booking_id,))
            
        connection.commit()
        return {"status": "success", "meddelande": "Bokningen är raderad och 10 poäng har dragits av."}
    except Exception as e:
        connection.rollback()
        return {"status": "error", "meddelande": str(e)}
    finally:
        connection.close()


@app.post("/api/spara-schema")
async def spara_schema(schema: dict):
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT frisor_id FROM frisorer WHERE epost = %s", (schema.get('epost'),))
            frisor = cursor.fetchone()
            if not frisor: return {"status": "error", "meddelande": "Hittade inte frisören."}
            
            sql = "INSERT INTO frisor_schema (frisor_id, datum, start_tid, slut_tid) VALUES (%s, %s, %s, %s)"
            cursor.execute(sql, (frisor['frisor_id'], schema.get('datum'), schema.get('start_tid'), schema.get('slut_tid')))
        connection.commit()
        return {"status": "success", "meddelande": "Arbetspasset sparat!"}
    finally:
        connection.close()

@app.get("/api/hamta-schema")
async def hamta_schema(epost: str):
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT frisor_id FROM frisorer WHERE epost = %s", (epost,))
            frisor = cursor.fetchone()
            if not frisor: return {"status": "error", "meddelande": "Hittade inte frisören."}
            
            sql = "SELECT schema_id, datum, start_tid, slut_tid FROM frisor_schema WHERE frisor_id = %s ORDER BY datum ASC"
            cursor.execute(sql, (frisor['frisor_id'],))
            schema = cursor.fetchall()
            for p in schema:
                p['datum'], p['start_tid'], p['slut_tid'] = str(p['datum']), str(p['start_tid']), str(p['slut_tid'])
            return {"status": "success", "schema": schema}
    finally:
        connection.close()

@app.delete("/api/ta-bort-schema/{schema_id}")
async def ta_bort_schema(schema_id: int):
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("DELETE FROM frisor_schema WHERE schema_id = %s", (schema_id,))
        connection.commit()
        return {"status": "success", "meddelande": "Arbetspasset raderat."}
    finally:
        connection.close()


@app.get("/produkter")
async def get_produkter():
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT * FROM produkter")
            return cursor.fetchall()
    finally:
        connection.close()

@app.post("/api/genomfor-kop")
async def genomfor_kop(order_data: dict):
    cart = order_data.get('cart', [])
    epost = order_data.get('epost') 
    
    if not cart: return {"status": "error", "meddelande": "Varukorgen är tom."}
    
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            for item in cart:
                cursor.execute("SELECT Lager_saldo FROM produkter WHERE produktnamn = %s", (item['namn'],))
                produkt = cursor.fetchone()
                if not produkt: return {"status": "error", "meddelande": f"Produkten {item['namn']} finns inte."}
                if produkt['Lager_saldo'] < item['antal']: return {"status": "error", "meddelande": f"Inte tillräckligt i lager för {item['namn']}."}
            
            kund_id = None
            if epost:
                cursor.execute("SELECT kund_id, bonuspoang FROM kunder WHERE epost = %s", (epost,))
                kund = cursor.fetchone()
                if kund: 
                    kund_id = kund['kund_id']

            for item in cart:
                cursor.execute("UPDATE produkter SET Lager_saldo = Lager_saldo - %s WHERE produktnamn = %s", (item['antal'], item['namn']))
                
                if kund_id:
                    cursor.execute("""
                        INSERT INTO order_historik (kund_id, produkt_namn, antal, pris_vid_kop) 
                        VALUES (%s, %s, %s, %s)
                    """, (kund_id, item['namn'], item['antal'], item['pris']))
            
            if epost:
               
                cursor.execute("UPDATE kunder SET bonuspoang = bonuspoang + %s WHERE epost = %s", (10, epost))
                meddelande = "Tack för köpet! Beställningen är genomförd, du har fått 10 nya poäng!"
            else:
                meddelande = "Tack för ditt köp! Tips: Logga in innan du handlar nästa gång för att samla bonuspoäng."

        connection.commit() 
        return {"status": "success", "meddelande": meddelande}
    except Exception as e:
        if connection: connection.rollback() 
        return {"status": "error", "meddelande": "Ett databasfel uppstod: " + str(e)}
    finally:
        if connection: connection.close()

   
@app.post("/api/skapa-produkt")
async def skapa_produkt(
    produktnamn: str = Form(...), 
    pris: int = Form(...), 
    lager_saldo: int = Form(...)
):
    filnamn = "Klippning.png" 

    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute(
                "INSERT INTO produkter (produktnamn, pris, Lager_saldo, bild_namn) VALUES (%s, %s, %s, %s)",
                (produktnamn, pris, lager_saldo, filnamn)
            )
        connection.commit()
        return {"status": "success", "meddelande": f"Produkten {produktnamn} har lagts till!"}
    except Exception as e:
        if connection: connection.rollback()
        return {"status": "error", "meddelande": str(e)}
    finally:
        if connection: connection.close()

@app.put("/api/uppdatera-lager")
async def uppdatera_lager(data: dict):
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("UPDATE produkter SET Lager_saldo = Lager_saldo + %s WHERE produktnamn = %s", (data.get('antal'), data.get('produktnamn')))
        connection.commit()
        return {"status": "success", "meddelande": "Lagersaldot har uppdaterats!"}
    except Exception as e:
        connection.rollback()
        return {"status": "error", "meddelande": str(e)}
    finally:
        connection.close()

@app.delete("/api/ta-bort-produkt/{produktnamn}")
async def ta_bort_produkt(produktnamn: str):
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("DELETE FROM produkter WHERE produktnamn = %s", (produktnamn,))
        connection.commit()
        return {"status": "success", "meddelande": "Produkten har raderats."}
    except Exception as e:
        connection.rollback()
        return {"status": "error", "meddelande": str(e)}
    finally:
        connection.close()


@app.get("/api/admin/alla-scheman")
async def admin_hamta_alla_scheman():
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            sql = """
                SELECT s.schema_id, s.datum, s.start_tid, s.slut_tid, f.namn 
                FROM frisor_schema s
                JOIN frisorer f ON s.frisor_id = f.frisor_id
                ORDER BY s.datum ASC, s.start_tid ASC
            """
            cursor.execute(sql)
            schema = cursor.fetchall()
            
            for p in schema:
                p['datum'] = str(p['datum'])
                p['start_tid'] = str(p['start_tid'])[:5] 
                p['slut_tid'] = str(p['slut_tid'])[:5]
                
            return {"status": "success", "schema": schema}
    except Exception as e:
        return {"status": "error", "meddelande": str(e)}
    finally:
        connection.close()


        
@app.get("/api/frisorer")
async def hamta_alla_frisorer():
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT frisor_id, namn, epost, is_admin FROM frisorer")
            return {"status": "success", "frisorer": cursor.fetchall()}
    except Exception as e:
        return {"status": "error", "meddelande": str(e)}
    finally:
        connection.close()

@app.post("/api/lagg-till-frisor")
async def lagg_till_frisor(data: dict):
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("INSERT INTO frisorer (epost, namn, losenord, is_admin) VALUES (%s, %s, %s, %s)",
                           (data.get('epost'), data.get('namn'), data.get('losenord'), data.get('is_admin')))
        connection.commit()
        return {"status": "success", "meddelande": "Frisören har lagts till!"}
    except Exception as e:
        connection.rollback()
        return {"status": "error", "meddelande": str(e)}
    finally:
        connection.close()

@app.delete("/api/ta-bort-frisor/{frisor_id}")
async def ta_bort_frisor(frisor_id: int):
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("DELETE FROM frisor_schema WHERE frisor_id = %s", (frisor_id,))
            cursor.execute("DELETE FROM bokningar WHERE frisor_id = %s", (frisor_id,))
            cursor.execute("DELETE FROM frisorer WHERE frisor_id = %s", (frisor_id,))
        connection.commit()
        return {"status": "success", "meddelande": "Frisören har tagits bort."}
    except Exception as e:
        connection.rollback()
        return {"status": "error", "meddelande": str(e)}
    finally:
        connection.close()

@app.get("/api/admin/bokningar")
async def admin_hamta_alla_bokningar():
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT b.boknings_id, b.start_tid, b.slut_tid,
                       k.fornamn, k.efternamn, k.telefon, 
                       f.namn as frisor_namn,
                       t.namn as tjanst_namn
                FROM bokningar b
                LEFT JOIN kunder k ON b.kund_id = k.kund_id
                LEFT JOIN frisorer f ON b.frisor_id = f.frisor_id
                LEFT JOIN tjanster t ON b.tjanst_id = t.tjanst_id
                ORDER BY b.start_tid DESC
            """)
            bokningar = cursor.fetchall()
            
            for b in bokningar:
                dt = b['start_tid']
                b['datum_tid'] = dt.strftime("%Y-%m-%d %H:%M")
                b['kund_info'] = f"{b['fornamn']} {b['efternamn']}" if b['fornamn'] else "Gäst"
                b['slut_tid'] = b['slut_tid'].strftime("%H:%M")
                
            return {"status": "success", "bokningar": bokningar}
    except Exception as e:
        return {"status": "error", "meddelande": str(e)}
    finally:
        connection.close()


@app.put("/api/uppdatera-produkt/{gammalt_namn}")
async def uppdatera_produkt(
    gammalt_namn: str,
    nytt_namn: str = Form(...),
    pris: int = Form(...),
    lager_saldo: int = Form(...),
):
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            
            sql = """UPDATE produkter 
                     SET produktnamn = %s, pris = %s, Lager_saldo = %s 
                     WHERE produktnamn = %s"""
            cursor.execute(sql, (nytt_namn, pris, lager_saldo, gammalt_namn))
        
        connection.commit()
        return {"status": "success", "meddelande": "Produkten har uppdaterats!"}
    except Exception as e:
        if connection: connection.rollback()
        return {"status": "error", "meddelande": str(e)}
    finally:
        if connection: connection.close()

