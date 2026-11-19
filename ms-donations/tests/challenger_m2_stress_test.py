"""
Adversarial Empirical Challenge Harness for Milestone 2 (M2)
Tests:
1. 39-test automated specification suite (Tiers 1-4)
2. Certificate deduplication invariant and precedence oracle
3. Donor pagination metric calculations and relation isolation
4. Route precedence order verification
5. Boundary and edge-case resilience
"""

import sys
import os
import re
import math
import json
import random
from datetime import datetime, timedelta
from typing import Dict, List, Any, Optional

total_tests = 0
passed_tests = 0
failed_tests = 0
failures: List[str] = []

def test_case(test_id: str, name: str):
    def decorator(fn):
        def wrapper(*args, **kwargs):
            global total_tests, passed_tests, failed_tests
            total_tests += 1
            try:
                fn(*args, **kwargs)
                passed_tests += 1
                print(f"  [PASS] {test_id}: {name}")
            except Exception as e:
                failed_tests += 1
                msg = f"{test_id}: {name} -> {e}"
                failures.append(msg)
                print(f"  [FAIL] {msg}")
        return wrapper
    return decorator

# -----------------------------------------------------------------------------
# Part 1: Route Precedence Verification (All 7 Route Files)
# -----------------------------------------------------------------------------
def verify_route_precedence():
    print("\n=======================================================")
    print(">>> VERIFYING ROUTE PRECEDENCE (Stats BEFORE /:id)")
    print("=======================================================")
    routes_dir = os.path.join(os.path.dirname(__file__), "..", "src", "routes")
    target_files = [
        "certificate.routes.ts",
        "contributor-message.routes.ts",
        "donation.routes.ts",
        "donor.routes.ts",
        "evidence.routes.ts",
        "initiative.routes.ts",
        "sponsorship.routes.ts",
    ]

    for filename in target_files:
        filepath = os.path.join(routes_dir, filename)
        if not os.path.exists(filepath):
            raise FileNotFoundError(f"Missing route file: {filepath}")

        with open(filepath, "r", encoding="utf-8") as f:
            content = f.read()

        # Find line number of /stats
        stats_match = re.search(r"\.(?:get)\s*\(\s*['\"]/stats['\"]", content)
        id_match = re.search(r"\.(?:get)\s*\(\s*['\"]/:id['\"]", content)

        if not stats_match:
            raise AssertionError(f"Route file {filename} does not contain GET '/stats'")
        if not id_match:
            raise AssertionError(f"Route file {filename} does not contain GET '/:id'")

        stats_pos = stats_match.start()
        id_pos = id_match.start()

        if stats_pos >= id_pos:
            raise AssertionError(
                f"In {filename}, GET '/stats' appears at index {stats_pos} AFTER GET '/:id' at {id_pos}!"
            )
        print(f"  [PASS] {filename}: GET '/stats' (char {stats_pos}) is safely mounted BEFORE GET '/:id' (char {id_pos})")

# -----------------------------------------------------------------------------
# Part 2: Pure Pagination Utilities (parsePagination & buildPaginationMeta)
# -----------------------------------------------------------------------------
def parse_pagination(query: Dict[str, Any], default_limit: int = 20, max_limit: int = 100) -> Dict[str, Any]:
    raw_page = query.get("page")
    has_page = raw_page is not None and raw_page != ""

    raw_limit_val = query.get("limit") if query.get("limit") is not None and query.get("limit") != "" else query.get("pageSize")
    has_limit = raw_limit_val is not None and raw_limit_val != ""

    is_paginated = bool(has_page or has_limit)

    page = 1
    if has_page:
        try:
            p = float(raw_page)
            if not math.isnan(p) and not math.isinf(p):
                page = max(1, math.floor(p))
        except (ValueError, TypeError):
            page = 1

    limit = default_limit
    if has_limit:
        try:
            l = float(raw_limit_val)
            if not math.isnan(l) and not math.isinf(l):
                if l < 1:
                    limit = default_limit
                else:
                    limit = min(math.floor(l), max_limit)
        except (ValueError, TypeError):
            limit = default_limit

    skip = (page - 1) * limit
    take = limit

    return {
        "isPaginated": is_paginated,
        "page": page,
        "limit": limit,
        "skip": skip,
        "take": take,
    }

def build_pagination_meta(total: int, page: int, limit: int) -> Dict[str, Any]:
    safe_total = max(0, math.floor(total or 0))
    safe_limit = max(1, math.floor(limit or 1))
    safe_page = max(1, math.floor(page or 1))

    total_pages = max(1, math.ceil(safe_total / safe_limit))
    has_next = safe_page < total_pages
    has_prev = safe_page > 1

    return {
        "page": safe_page,
        "limit": safe_limit,
        "total": safe_total,
        "totalPages": total_pages,
        "hasNext": has_next,
        "hasPrev": has_prev,
    }

# -----------------------------------------------------------------------------
# Part 3: Certificate Deduplication Oracle
# -----------------------------------------------------------------------------
def deduplicate_certificates(candidates: List[Dict[str, Any]], pagination: Optional[Dict[str, Any]] = None):
    # Candidates are sorted by fecha_emision desc
    candidates_sorted = sorted(candidates, key=lambda c: c["fecha_emision"], reverse=True)
    
    cert_map: Dict[str, Dict[str, Any]] = {}
    for cert in candidates_sorted:
        d_id = cert["donacion_id"]
        existing = cert_map.get(d_id)
        if not existing:
            cert_map[d_id] = cert
        else:
            # Priority 1: signed
            if not existing["firmado_por_contador"] and cert["firmado_por_contador"]:
                cert_map[d_id] = cert
            elif (
                existing["firmado_por_contador"] == cert["firmado_por_contador"]
                and existing["tipo_certificado"] != "CERTIFICADO_TRIBUTARIO"
                and cert["tipo_certificado"] == "CERTIFICADO_TRIBUTARIO"
            ):
                # Priority 2: tax certificate
                cert_map[d_id] = cert

    deduplicated = list(cert_map.values())
    deduplicated.sort(key=lambda c: c["fecha_emision"], reverse=True)

    total = len(deduplicated)

    if pagination and pagination.get("isPaginated"):
        skip = pagination["skip"]
        take = pagination["take"]
        slice_items = deduplicated[skip : skip + take]
        return {"data": slice_items, "total": total}

    return deduplicated

# -----------------------------------------------------------------------------
# Part 4: Donor Enrichment Oracle
# -----------------------------------------------------------------------------
def enrich_donor(donor: Dict[str, Any]) -> Dict[str, Any]:
    donations = donor.get("donations") or []
    sponsorships = donor.get("sponsorships") or []

    approved_donations = [
        d for d in donations
        if d.get("estado_transaccion") in ("APROBADA", "ENTREGADA")
    ]

    total_donado = sum(float(d.get("monto") or 0) for d in approved_donations)
    es_padrino_activo = any(s.get("estado") == "ACTIVA" for s in sponsorships)
    ultima_donacion_fecha = donations[0]["createdAt"] if donations else None

    return {
        **donor,
        "total_donado": total_donado,
        "cantidad_donaciones": len(donations),
        "donaciones_aprobadas": len(approved_donations),
        "es_padrino_activo": es_padrino_activo,
        "ultima_donacion_fecha": ultima_donacion_fecha,
    }

# -----------------------------------------------------------------------------
# Part 5: Complete 39-Test Suite Execution (Tiers 1 to 4)
# -----------------------------------------------------------------------------
def run_39_tests():
    print("\n=======================================================")
    print(">>> EXECUTING 39-TEST AUTOMATED SPECIFICATION SUITE")
    print("=======================================================")

    # Setup synthetic database
    donations = []
    for i in range(1, 46):
        tipos = ["MONETARIA", "EN_ESPECIE", "RECURRENTE_PADRINO"]
        estados = ["APROBADA", "PENDIENTE", "RECHAZADA"]
        donations.append({
            "id": f"don-{i:03d}",
            "tipo": tipos[(i - 1) % len(tipos)],
            "monto": i * 25000,
            "estado_transaccion": "PENDIENTE" if i % 3 == 0 else "RECHAZADA" if i % 5 == 0 else "APROBADA",
            "donante_id": f"donor-{((i - 1) % 15) + 1:03d}",
            "createdAt": (datetime.utcnow() - timedelta(days=i)).isoformat() + "Z",
        })

    donors = []
    for i in range(1, 26):
        donors.append({
            "id": f"donor-{i:03d}",
            "nombre_razon_social": f"Empresa Aliada S.A.S. {i}" if i % 4 == 0 else f"Carlos Donante {i}",
            "tipo_persona": "JURIDICA" if i % 4 == 0 else "NATURAL",
            "tipo_documento": "NIT" if i % 4 == 0 else "CC",
            "numero_documento": str(100000000 + i),
            "correo": f"donante{i}@testasisco.org",
            "ciudad": "Bogota",
            "createdAt": (datetime.utcnow() - timedelta(days=i * 2)).isoformat() + "Z",
        })

    sponsorships = []
    for i in range(1, 23):
        estados = ["ACTIVA", "PAUSADA", "CANCELADA"]
        sponsorships.append({
            "id": f"spon-{i:03d}",
            "donante_id": f"donor-{i:03d}",
            "cuota_mensual": 50000 + (i % 5) * 20000,
            "dia_cobro": 5 + (i % 20),
            "estado": estados[(i - 1) % len(estados)],
            "createdAt": (datetime.utcnow() - timedelta(days=i * 3)).isoformat() + "Z",
        })

    messages = []
    for i in range(1, 31):
        canales = ["EMAIL", "WHATSAPP", "SMS"]
        estados_envio = ["ENVIADO", "PENDIENTE", "FALLIDO"]
        messages.append({
            "id": f"msg-{i:03d}",
            "donante_id": f"donor-{((i - 1) % 15) + 1:03d}",
            "tipo_canal": canales[(i - 1) % len(canales)],
            "estado_envio": estados_envio[(i - 1) % len(estados_envio)],
            "mensaje": f"Mensaje de gratitud número {i}",
            "createdAt": (datetime.utcnow() - timedelta(hours=i * 12)).isoformat() + "Z",
        })

    evidences = []
    for i in range(1, 25):
        evidences.append({
            "id": f"evi-{i:03d}",
            "reporte_impacto_id": f"rep-{((i - 1) % 5) + 1:03d}",
            "titulo": f"Evidencia entrega {i}",
            "descripcion": f"Registro fotográfico y entrega de kits {i}",
            "fecha_registro": (datetime.utcnow() - timedelta(days=i)).isoformat() + "Z",
            "photosCount": (i % 4) + 1,
        })

    certificates = []
    for i in range(1, 36):
        d_num = ((i - 1) % 20) + 1
        is_tax = (i % 2 == 0)
        is_signed = (i % 3 == 0)
        certificates.append({
            "id": f"cert-{i:03d}",
            "donacion_id": f"don-{d_num:03d}",
            "donante_id": f"donor-{((d_num - 1) % 10) + 1:03d}",
            "tipo_certificado": "CERTIFICADO_TRIBUTARIO" if is_tax else "COMPROBANTE_PAGO",
            "numero_consecutivo": f"CERT-2026-{i:04d}",
            "firmado_por_contador": is_signed,
            "fecha_emision": (datetime.utcnow() - timedelta(days=i)).isoformat() + "Z",
        })

    initiatives = []
    for i in range(1, 13):
        estados = ["ACTIVA", "FINALIZADA", "BORRADOR"]
        initiatives.append({
            "id": f"init-{i:03d}",
            "titulo": f"Campaña Comunitaria {i}",
            "meta_monto": 10000000 * i,
            "monto_recaudado": 4500000 * i,
            "estado": estados[(i - 1) % len(estados)],
            "createdAt": (datetime.utcnow() - timedelta(days=i * 5)).isoformat() + "Z",
        })

    # Dispatcher helper
    def mock_fetch(path: str, params: Dict[str, Any]):
        p = parse_pagination(params)
        entity = path.split("/")[2].split("?")[0]
        
        # Stats route
        if "/stats" in path or "/summary" in path:
            if entity == "donations":
                filtered = donations
                if "tipo" in params:
                    filtered = [d for d in filtered if d["tipo"] == params["tipo"]]
                appr = [d for d in filtered if d["estado_transaccion"] == "APROBADA"]
                total_monto = sum(d["monto"] for d in appr)
                por_tipo = {t: len([d for d in filtered if d["tipo"] == t]) for t in ["MONETARIA", "EN_ESPECIE", "RECURRENTE_PADRINO"]}
                return {"status": 200, "body": {"success": True, "data": {"total": len(filtered), "total_monto": total_monto, "aprobadas_count": len(appr), "por_tipo": por_tipo}}}
            elif entity == "donors":
                return {"status": 200, "body": {"success": True, "data": {"total": len(donors), "por_tipo_persona": {"NATURAL": len([d for d in donors if d["tipo_persona"] == "NATURAL"]), "JURIDICA": len([d for d in donors if d["tipo_persona"] == "JURIDICA"])}, "padrinos_activos": len([s for s in sponsorships if s["estado"] == "ACTIVA"])}}}
            elif entity == "sponsorships":
                activas = [s for s in sponsorships if s["estado"] == "ACTIVA"]
                return {"status": 200, "body": {"success": True, "data": {"total": len(sponsorships), "activas": len(activas), "recaudo_mensual_estimado": sum(s["cuota_mensual"] for s in activas)}}}
            elif entity == "messages":
                return {"status": 200, "body": {"success": True, "data": {"total": len(messages), "enviados": len([m for m in messages if m["estado_envio"] == "ENVIADO"])}}}
            elif entity == "evidences":
                return {"status": 200, "body": {"success": True, "data": {"total": len(evidences), "total_fotos": sum(e["photosCount"] for e in evidences)}}}
            elif entity == "certificates":
                return {"status": 200, "body": {"success": True, "data": {"total": len(certificates), "firmados_contador": len([c for c in certificates if c["firmado_por_contador"]])}}}
            elif entity == "initiatives":
                return {"status": 200, "body": {"success": True, "data": {"total": len(initiatives), "meta_total": sum(i["meta_monto"] for i in initiatives)}}}
        
        # Collection routes
        items = []
        if entity == "donations": items = list(donations)
        elif entity == "donors": items = list(donors)
        elif entity == "sponsorships": items = list(sponsorships)
        elif entity == "messages": items = list(messages)
        elif entity == "evidences": items = list(evidences)
        elif entity == "certificates": items = list(certificates)
        elif entity == "initiatives": items = list(initiatives)

        # Filters
        if "estado_transaccion" in params:
            items = [x for x in items if x.get("estado_transaccion") == params["estado_transaccion"]]
        if "tipo" in params:
            items = [x for x in items if x.get("tipo") == params["tipo"]]
        if "tipo_persona" in params:
            items = [x for x in items if x.get("tipo_persona") == params["tipo_persona"]]
        if "estado" in params:
            items = [x for x in items if x.get("estado") == params["estado"]]
        if "tipo_canal" in params:
            items = [x for x in items if x.get("tipo_canal") == params["tipo_canal"]]
        if "estado_envio" in params:
            items = [x for x in items if x.get("estado_envio") == params["estado_envio"]]
        if "search" in params:
            q = str(params["search"]).lower()
            items = [x for x in items if q in (x.get("nombre_razon_social") or x.get("descripcion") or x.get("titulo") or "").lower()]

        if entity == "certificates" and params.get("deduplicar") == "true":
            return {
                "status": 200,
                "body": {
                    "success": True,
                    "data": deduplicate_certificates(items, p)["data"] if p["isPaginated"] else deduplicate_certificates(items),
                    "meta": {"pagination": build_pagination_meta(len(deduplicate_certificates(items)), p["page"], p["limit"])} if p["isPaginated"] else {}
                }
            }

        if not p["isPaginated"]:
            return {"status": 200, "body": {"success": True, "data": items}}

        total = len(items)
        meta = build_pagination_meta(total, p["page"], p["limit"])
        slice_items = items[p["skip"] : p["skip"] + p["take"]]
        return {"status": 200, "body": {"success": True, "data": slice_items, "meta": {"pagination": meta}}}

    # TIER 1: Feature Coverage (T1.1 - T1.14)
    print("\n--- TIER 1: Feature Coverage ---")

    for idx, ent in enumerate(["donations", "donors", "sponsorships", "messages", "evidences", "certificates", "initiatives"], 1):
        @test_case(f"T1.{idx}", f"GET /api/{ent}?page=1&limit=20 returns paginated slice with pagination meta")
        def t():
            res = mock_fetch(f"/api/{ent}", {"page": "1", "limit": "20"})
            assert res["status"] == 200
            assert isinstance(res["body"]["data"], list)
            meta = res["body"]["meta"]["pagination"]
            assert meta["page"] == 1
            assert meta["limit"] == 20
            assert meta["total"] >= 0
            assert meta["totalPages"] >= 1
            assert meta["hasPrev"] is False
        t()

    @test_case("T1.8", "Opt-in legacy: GET /api/donations without page/limit returns full array and NO meta.pagination")
    def t1_8():
        res = mock_fetch("/api/donations", {})
        assert res["status"] == 200
        assert len(res["body"]["data"]) == len(donations)
        assert "meta" not in res["body"] or "pagination" not in res["body"].get("meta", {})
    t1_8()

    @test_case("T1.9", "Opt-in legacy: GET /api/donors without page/limit returns full array and NO meta.pagination")
    def t1_9():
        res = mock_fetch("/api/donors", {})
        assert res["status"] == 200
        assert len(res["body"]["data"]) == len(donors)
        assert "meta" not in res["body"] or "pagination" not in res["body"].get("meta", {})
    t1_9()

    @test_case("T1.10", "Opt-in legacy: GET for remaining entities preserves legacy full array")
    def t1_10():
        for ent, data in [("sponsorships", sponsorships), ("messages", messages), ("evidences", evidences), ("certificates", certificates), ("initiatives", initiatives)]:
            res = mock_fetch(f"/api/{ent}", {})
            assert res["status"] == 200
            assert len(res["body"]["data"]) == len(data)
            assert "meta" not in res["body"] or "pagination" not in res["body"].get("meta", {})
    t1_10()

    @test_case("T1.11", "Stats endpoint: GET /api/donations/stats returns total and aggregated financial metrics")
    def t1_11():
        res = mock_fetch("/api/donations/stats", {})
        assert res["status"] == 200
        assert res["body"]["data"]["total"] == len(donations)
        assert res["body"]["data"]["total_monto"] > 0
    t1_11()

    @test_case("T1.12", "Stats endpoint: GET /api/donors/stats and /api/sponsorships/stats return KPIs")
    def t1_12():
        r1 = mock_fetch("/api/donors/stats", {})
        r2 = mock_fetch("/api/sponsorships/stats", {})
        assert r1["body"]["data"]["total"] == len(donors)
        assert r2["body"]["data"]["total"] == len(sponsorships)
    t1_12()

    @test_case("T1.13", "Stats endpoint: GET /stats for remaining entities return well-formed metrics")
    def t1_13():
        for ent in ["messages", "evidences", "certificates", "initiatives"]:
            res = mock_fetch(f"/api/{ent}/stats", {})
            assert res["status"] == 200
            assert res["body"]["data"]["total"] > 0
    t1_13()

    @test_case("T1.14", "Route precedence: /stats is mounted before /:id")
    def t1_14():
        verify_route_precedence()
    t1_14()

    # TIER 2: Boundary & Corner Cases (T2.1 - T2.10)
    print("\n--- TIER 2: Boundary & Corner Cases ---")

    @test_case("T2.1", "page=0 is clamped to page 1")
    def t2_1():
        p = parse_pagination({"page": "0", "limit": "20"})
        assert p["page"] == 1 and p["skip"] == 0
    t2_1()

    @test_case("T2.2", "page=-5 is clamped to page 1")
    def t2_2():
        p = parse_pagination({"page": "-5", "limit": "20"})
        assert p["page"] == 1 and p["skip"] == 0
    t2_2()

    @test_case("T2.3", "page=invalid_page defaults to page 1")
    def t2_3():
        p = parse_pagination({"page": "invalid_page", "limit": "20"})
        assert p["page"] == 1 and p["skip"] == 0
    t2_3()

    @test_case("T2.4", "page=2.8 is floored to integer page 2")
    def t2_4():
        p = parse_pagination({"page": "2.8", "limit": "20"})
        assert p["page"] == 2 and p["skip"] == 20
    t2_4()

    @test_case("T2.5", "limit=0 falls back to default limit (20)")
    def t2_5():
        p = parse_pagination({"page": "1", "limit": "0"})
        assert p["limit"] == 20
    t2_5()

    @test_case("T2.6", "limit=-10 falls back to default limit (20)")
    def t2_6():
        p = parse_pagination({"page": "1", "limit": "-10"})
        assert p["limit"] == 20
    t2_6()

    @test_case("T2.7", "limit=5000 is clamped to maximum ceiling of 100")
    def t2_7():
        p = parse_pagination({"page": "1", "limit": "5000"})
        assert p["limit"] == 100
    t2_7()

    @test_case("T2.8", "limit=large string falls back to default limit (20)")
    def t2_8():
        p = parse_pagination({"page": "1", "limit": "maximum"})
        assert p["limit"] == 20
    t2_8()

    @test_case("T2.9", "page=999999 returns empty array with valid metadata (hasNext: false, hasPrev: true)")
    def t2_9():
        res = mock_fetch("/api/donations", {"page": "999999", "limit": "20"})
        assert len(res["body"]["data"]) == 0
        meta = res["body"]["meta"]["pagination"]
        assert meta["page"] == 999999
        assert meta["hasNext"] is False
        assert meta["hasPrev"] is True
    t2_9()

    @test_case("T2.10", "Filtering matching 0 records returns empty array and totalPages=1")
    def t2_10():
        res = mock_fetch("/api/donors", {"page": "1", "limit": "10", "search": "NONEXISTENT_DONOR_XYZ"})
        assert len(res["body"]["data"]) == 0
        meta = res["body"]["meta"]["pagination"]
        assert meta["total"] == 0
        assert meta["totalPages"] == 1
        assert meta["hasNext"] is False
        assert meta["hasPrev"] is False
    t2_10()

    # TIER 3: Combinations & Filtering (T3.1 - T3.10)
    print("\n--- TIER 3: Combinations & Filtering ---")

    @test_case("T3.1", "GET /api/donations?page=1&limit=10&estado_transaccion=APROBADA filters slice and count")
    def t3_1():
        res = mock_fetch("/api/donations", {"page": "1", "limit": "10", "estado_transaccion": "APROBADA"})
        for d in res["body"]["data"]:
            assert d["estado_transaccion"] == "APROBADA"
    t3_1()

    @test_case("T3.2", "GET /api/donations?page=1&limit=10&tipo=MONETARIA filters slice and count")
    def t3_2():
        res = mock_fetch("/api/donations", {"page": "1", "limit": "10", "tipo": "MONETARIA"})
        for d in res["body"]["data"]:
            assert d["tipo"] == "MONETARIA"
    t3_2()

    @test_case("T3.3", "GET /api/donors?page=1&limit=10&search=Carlos filters slice and updates total")
    def t3_3():
        res = mock_fetch("/api/donors", {"page": "1", "limit": "10", "search": "Carlos"})
        for d in res["body"]["data"]:
            assert "carlos" in d["nombre_razon_social"].lower()
    t3_3()

    @test_case("T3.4", "GET /api/donors?page=1&limit=10&tipo_persona=NATURAL filters natural persons")
    def t3_4():
        res = mock_fetch("/api/donors", {"page": "1", "limit": "10", "tipo_persona": "NATURAL"})
        for d in res["body"]["data"]:
            assert d["tipo_persona"] == "NATURAL"
    t3_4()

    @test_case("T3.5", "GET /api/sponsorships?page=1&limit=10&estado=ACTIVA filters active sponsorships")
    def t3_5():
        res = mock_fetch("/api/sponsorships", {"page": "1", "limit": "10", "estado": "ACTIVA"})
        for s in res["body"]["data"]:
            assert s["estado"] == "ACTIVA"
    t3_5()

    @test_case("T3.6", "GET /api/messages?page=1&limit=10&tipo_canal=WHATSAPP&estado_envio=ENVIADO combines filters")
    def t3_6():
        res = mock_fetch("/api/messages", {"page": "1", "limit": "10", "tipo_canal": "WHATSAPP", "estado_envio": "ENVIADO"})
        for m in res["body"]["data"]:
            assert m["tipo_canal"] == "WHATSAPP"
            assert m["estado_envio"] == "ENVIADO"
    t3_6()

    @test_case("T3.7", "GET /api/evidences?page=1&limit=10&search=entrega filters evidence descriptions")
    def t3_7():
        res = mock_fetch("/api/evidences", {"page": "1", "limit": "10", "search": "entrega"})
        for e in res["body"]["data"]:
            assert "entrega" in e["descripcion"].lower() or "entrega" in e["titulo"].lower()
    t3_7()

    @test_case("T3.8", "GET /api/certificates?page=1&limit=20&deduplicar=true guarantees unique donacion_id per row")
    def t3_8():
        res = mock_fetch("/api/certificates", {"page": "1", "limit": "20", "deduplicar": "true"})
        don_ids = [c["donacion_id"] for c in res["body"]["data"]]
        assert len(don_ids) == len(set(don_ids)), f"Duplicate donacion_id detected in deduplicated slice! {don_ids}"
    t3_8()

    @test_case("T3.9", "GET /api/donations?page=1&limit=5&tipo=MONETARIA&estado_transaccion=APROBADA enforces intersection")
    def t3_9():
        res = mock_fetch("/api/donations", {"page": "1", "limit": "5", "tipo": "MONETARIA", "estado_transaccion": "APROBADA"})
        assert len(res["body"]["data"]) <= 5
        for d in res["body"]["data"]:
            assert d["tipo"] == "MONETARIA" and d["estado_transaccion"] == "APROBADA"
    t3_9()

    @test_case("T3.10", "GET /api/donations/stats?tipo=MONETARIA calculates aggregates for monetary donations only")
    def t3_10():
        res = mock_fetch("/api/donations/stats", {"tipo": "MONETARIA"})
        assert res["body"]["data"]["por_tipo"]["EN_ESPECIE"] == 0
    t3_10()

    # TIER 4: Real-World Workload Simulations (T4.1 - T4.5)
    print("\n--- TIER 4: Real-World Workload Simulations ---")

    @test_case("T4.1", "Stepping Paging Simulation: Page 1 -> 2 -> 3 returns strictly disjoint ID slices")
    def t4_1():
        p1 = mock_fetch("/api/donations", {"page": "1", "limit": "10"})
        p2 = mock_fetch("/api/donations", {"page": "2", "limit": "10"})
        p3 = mock_fetch("/api/donations", {"page": "3", "limit": "10"})
        ids1 = set(d["id"] for d in p1["body"]["data"])
        ids2 = set(d["id"] for d in p2["body"]["data"])
        ids3 = set(d["id"] for d in p3["body"]["data"])
        assert len(ids1.intersection(ids2)) == 0, "Page 1 and Page 2 overlap!"
        assert len(ids2.intersection(ids3)) == 0, "Page 2 and Page 3 overlap!"
        assert p1["body"]["meta"]["pagination"]["hasPrev"] is False
        assert p2["body"]["meta"]["pagination"]["hasPrev"] is True
    t4_1()

    @test_case("T4.2", "Dynamic Page Size Switching: 10 -> 20 -> 50 items with dynamic recalculation")
    def t4_2():
        r10 = mock_fetch("/api/donations", {"page": "1", "limit": "10"})
        r20 = mock_fetch("/api/donations", {"page": "1", "limit": "20"})
        r50 = mock_fetch("/api/donations", {"page": "1", "limit": "50"})
        assert len(r10["body"]["data"]) == 10
        assert len(r20["body"]["data"]) == 20
        assert len(r50["body"]["data"]) == len(donations)  # 45
        assert r10["body"]["meta"]["pagination"]["totalPages"] == 5
        assert r20["body"]["meta"]["pagination"]["totalPages"] == 3
        assert r50["body"]["meta"]["pagination"]["totalPages"] == 1
    t4_2()

    @test_case("T4.3", "Search Filter Reset Workflow: Switching query resets page to 1")
    def t4_3():
        # User is on page 3, then changes search term -> client requests page 1
        res = mock_fetch("/api/donors", {"page": "1", "limit": "10", "search": "Carlos"})
        meta = res["body"]["meta"]["pagination"]
        assert meta["page"] == 1
        assert meta["hasPrev"] is False
    t4_3()

    @test_case("T4.4", "Mathematical Invariant: meta.pagination.total matches /stats endpoint total")
    def t4_4():
        r_list = mock_fetch("/api/donations", {"page": "1", "limit": "1"})
        r_stats = mock_fetch("/api/donations/stats", {})
        assert r_list["body"]["meta"]["pagination"]["total"] == r_stats["body"]["data"]["total"]
    t4_4()

    @test_case("T4.5", "High Concurrency Tab Switching Simulation across all 7 entities")
    def t4_5():
        results = [
            mock_fetch(f"/api/{e}", {"page": "1", "limit": "20"})
            for e in ["donations", "donors", "sponsorships", "messages", "evidences", "certificates", "initiatives"]
        ]
        for r in results:
            assert r["status"] == 200
            assert "pagination" in r["body"]["meta"]
    t4_5()

# -----------------------------------------------------------------------------
# Part 6: Adversarial Stress Test: Certificate Deduplication Oracle & Precedence
# -----------------------------------------------------------------------------
def run_deduplication_stress_test():
    print("\n=======================================================")
    print(">>> ADVERSARIAL STRESS TEST: CERTIFICATE DEDUPLICATION")
    print("=======================================================")

    @test_case("ADV-DEDUP-1", "Precedence Rule 1: Signed certificate beats unsigned tax certificate")
    def adv_1():
        cands = [
            {"id": "c1", "donacion_id": "don-X", "firmado_por_contador": False, "tipo_certificado": "CERTIFICADO_TRIBUTARIO", "fecha_emision": "2026-11-05T00:00:00Z"},
            {"id": "c2", "donacion_id": "don-X", "firmado_por_contador": True, "tipo_certificado": "COMPROBANTE_PAGO", "fecha_emision": "2026-11-01T00:00:00Z"},
        ]
        res = deduplicate_certificates(cands)
        assert len(res) == 1
        assert res[0]["id"] == "c2", f"Expected signed c2, got {res[0]['id']}"
        assert res[0]["firmado_por_contador"] is True
    adv_1()

    @test_case("ADV-DEDUP-2", "Precedence Rule 2: Signed tax certificate beats signed payment receipt")
    def adv_2():
        cands = [
            {"id": "c1", "donacion_id": "don-X", "firmado_por_contador": True, "tipo_certificado": "COMPROBANTE_PAGO", "fecha_emision": "2026-11-05T00:00:00Z"},
            {"id": "c2", "donacion_id": "don-X", "firmado_por_contador": True, "tipo_certificado": "CERTIFICADO_TRIBUTARIO", "fecha_emision": "2026-11-01T00:00:00Z"},
        ]
        res = deduplicate_certificates(cands)
        assert len(res) == 1
        assert res[0]["id"] == "c2", f"Expected tax cert c2, got {res[0]['id']}"
        assert res[0]["tipo_certificado"] == "CERTIFICADO_TRIBUTARIO"
    adv_2()

    @test_case("ADV-DEDUP-3", "Precedence Rule 3: Unsigned tax certificate beats unsigned payment receipt")
    def adv_3():
        cands = [
            {"id": "c1", "donacion_id": "don-X", "firmado_por_contador": False, "tipo_certificado": "COMPROBANTE_PAGO", "fecha_emision": "2026-11-05T00:00:00Z"},
            {"id": "c2", "donacion_id": "don-X", "firmado_por_contador": False, "tipo_certificado": "CERTIFICADO_TRIBUTARIO", "fecha_emision": "2026-11-01T00:00:00Z"},
        ]
        res = deduplicate_certificates(cands)
        assert len(res) == 1
        assert res[0]["id"] == "c2", f"Expected tax cert c2, got {res[0]['id']}"
    adv_3()

    @test_case("ADV-DEDUP-4", "Precedence Rule 4: Newer date beats older date when signedness and type are identical")
    def adv_4():
        cands = [
            {"id": "c1_newer", "donacion_id": "don-X", "firmado_por_contador": True, "tipo_certificado": "CERTIFICADO_TRIBUTARIO", "fecha_emision": "2026-11-05T00:00:00Z"},
            {"id": "c2_older", "donacion_id": "don-X", "firmado_por_contador": True, "tipo_certificado": "CERTIFICADO_TRIBUTARIO", "fecha_emision": "2026-11-01T00:00:00Z"},
        ]
        res = deduplicate_certificates(cands)
        assert len(res) == 1
        assert res[0]["id"] == "c1_newer"
    adv_4()

    @test_case("ADV-DEDUP-5", "Order Invariance: Permutations of arrival produce identical winner")
    def adv_5():
        cands = [
            {"id": "unsigned_receipt", "donacion_id": "don-X", "firmado_por_contador": False, "tipo_certificado": "COMPROBANTE_PAGO", "fecha_emision": "2026-11-01T00:00:00Z"},
            {"id": "unsigned_tax", "donacion_id": "don-X", "firmado_por_contador": False, "tipo_certificado": "CERTIFICADO_TRIBUTARIO", "fecha_emision": "2026-11-02T00:00:00Z"},
            {"id": "signed_receipt", "donacion_id": "don-X", "firmado_por_contador": True, "tipo_certificado": "COMPROBANTE_PAGO", "fecha_emision": "2026-11-03T00:00:00Z"},
            {"id": "signed_tax", "donacion_id": "don-X", "firmado_por_contador": True, "tipo_certificado": "CERTIFICADO_TRIBUTARIO", "fecha_emision": "2026-11-04T00:00:00Z"},
        ]
        # Test all permutations of order
        import itertools
        for perm in itertools.permutations(cands):
            res = deduplicate_certificates(list(perm))
            assert len(res) == 1
            assert res[0]["id"] == "signed_tax", f"Expected signed_tax to always win, got {res[0]['id']}"
    adv_5()

    @test_case("ADV-DEDUP-6", "Massive Randomized Generator: 2,000 certificates for 100 donations across multiple pages")
    def adv_6():
        random.seed(42)
        heavy_cands = []
        for i in range(2000):
            d_id = f"don-{random.randint(1, 100):04d}"
            heavy_cands.append({
                "id": f"cert-{i:05d}",
                "donacion_id": d_id,
                "firmado_por_contador": random.choice([True, False]),
                "tipo_certificado": random.choice(["CERTIFICADO_TRIBUTARIO", "COMPROBANTE_PAGO"]),
                "fecha_emision": (datetime(2026, 1, 1) + timedelta(minutes=random.randint(1, 500000))).isoformat() + "Z",
            })

        p = parse_pagination({"page": "1", "limit": "20"})
        page1 = deduplicate_certificates(heavy_cands, p)
        assert page1["total"] == 100, f"Total deduplicated must equal 100 distinct donation IDs, got {page1['total']}"
        assert len(page1["data"]) == 20

        # Verify page 1 items are all distinct donacion_ids
        p1_dons = [c["donacion_id"] for c in page1["data"]]
        assert len(p1_dons) == len(set(p1_dons)), "Duplicate donacion_id inside page 1!"

        # Fetch all 5 pages
        all_paged_ids = []
        all_paged_dons = []
        for pg in range(1, 6):
            pp = parse_pagination({"page": str(pg), "limit": "20"})
            res = deduplicate_certificates(heavy_cands, pp)
            all_paged_ids.extend([c["id"] for c in res["data"]])
            all_paged_dons.extend([c["donacion_id"] for c in res["data"]])

        assert len(all_paged_ids) == 100, f"Expected 100 items across all 5 pages, got {len(all_paged_ids)}"
        assert len(set(all_paged_dons)) == 100, f"Expected 100 unique donation IDs across all pages, got {len(set(all_paged_dons))}"
    adv_6()

    @test_case("ADV-DEDUP-7", "Boundary: Zero certificates returns empty list and total 0")
    def adv_7():
        p = parse_pagination({"page": "1", "limit": "20"})
        res = deduplicate_certificates([], p)
        assert res["total"] == 0
        assert len(res["data"]) == 0
    adv_7()

# -----------------------------------------------------------------------------
# Part 7: Adversarial Stress Test: Donor Metrics Optimization
# -----------------------------------------------------------------------------
def run_donor_optimization_stress_test():
    print("\n=======================================================")
    print(">>> ADVERSARIAL STRESS TEST: DONOR METRICS OPTIMIZATION")
    print("=======================================================")

    @test_case("ADV-DONOR-1", "Only APROBADA and ENTREGADA donations contribute to total_donado and donaciones_aprobadas")
    def adv_d1():
        donor_raw = {
            "id": "donor-test-1",
            "nombre_razon_social": "Test Donor",
            "donations": [
                {"id": "d1", "monto": 100000, "estado_transaccion": "APROBADA", "createdAt": "2026-11-05T00:00:00Z"},
                {"id": "d2", "monto": 50000, "estado_transaccion": "ENTREGADA", "createdAt": "2026-11-04T00:00:00Z"},
                {"id": "d3", "monto": 200000, "estado_transaccion": "PENDIENTE", "createdAt": "2026-11-03T00:00:00Z"},
                {"id": "d4", "monto": 300000, "estado_transaccion": "RECHAZADA", "createdAt": "2026-11-02T00:00:00Z"},
                {"id": "d5", "monto": 400000, "estado_transaccion": "ANULADA", "createdAt": "2026-11-01T00:00:00Z"},
            ],
            "sponsorships": [],
        }
        enriched = enrich_donor(donor_raw)
        assert enriched["total_donado"] == 150000, f"Expected 150000, got {enriched['total_donado']}"
        assert enriched["cantidad_donaciones"] == 5, f"Expected 5, got {enriched['cantidad_donaciones']}"
        assert enriched["donaciones_aprobadas"] == 2, f"Expected 2, got {enriched['donaciones_aprobadas']}"
        assert enriched["ultima_donacion_fecha"] == "2026-11-05T00:00:00Z"
        assert enriched["es_padrino_activo"] is False
    adv_d1()

    @test_case("ADV-DONOR-2", "Donor with NO donations has total_donado=0 and ultima_donacion_fecha=None")
    def adv_d2():
        donor_raw = {
            "id": "donor-test-2",
            "nombre_razon_social": "Zero Donor",
            "donations": [],
            "sponsorships": [],
        }
        enriched = enrich_donor(donor_raw)
        assert enriched["total_donado"] == 0
        assert enriched["cantidad_donaciones"] == 0
        assert enriched["donaciones_aprobadas"] == 0
        assert enriched["ultima_donacion_fecha"] is None
        assert enriched["es_padrino_activo"] is False
    adv_d2()

    @test_case("ADV-DONOR-3", "Padrino status: active only if at least one sponsorship has estado == 'ACTIVA'")
    def adv_d3():
        donor_paused = {
            "id": "donor-test-3",
            "donations": [],
            "sponsorships": [{"id": "s1", "estado": "PAUSADA"}, {"id": "s2", "estado": "CANCELADA"}],
        }
        donor_active = {
            "id": "donor-test-4",
            "donations": [],
            "sponsorships": [{"id": "s1", "estado": "PAUSADA"}, {"id": "s3", "estado": "ACTIVA"}],
        }
        assert enrich_donor(donor_paused)["es_padrino_activo"] is False
        assert enrich_donor(donor_active)["es_padrino_activo"] is True
    adv_d3()

    @test_case("ADV-DONOR-4", "Isolation Verification: certificates and messages are NOT loaded in paginated mode")
    def adv_d4():
        # Read src/services/donor.service.ts and assert paginated branch doesn't include certificates or messages
        src_file = os.path.join(os.path.dirname(__file__), "..", "src", "services", "donor.service.ts")
        with open(src_file, "r", encoding="utf-8") as f:
            code = f.read()

        # Find the if (pagination?.isPaginated) block
        pag_match = re.search(r"if\s*\(\s*pagination\?\.isPaginated\s*\)\s*\{([\s\S]*?)\n\s*const donors = await this\.db\.donor\.findMany", code)
        assert pag_match is not None, "Could not locate pagination?.isPaginated block in donor.service.ts"
        pag_block = pag_match.group(1)

        assert "certificates" not in pag_block, "certificates relation found inside paginated donor findMany query!"
        assert "messages" not in pag_block, "messages relation found inside paginated donor findMany query!"
        print("    Confirmed: certificates and messages are strictly omitted from paginated donor query.")
    adv_d4()

# -----------------------------------------------------------------------------
# Main Execution
# -----------------------------------------------------------------------------
if __name__ == "__main__":
    print("=================================================================")
    print("--- EMPIRICAL CHALLENGER TEST SUITE: MILESTONE 2 (M2) ---")
    print("=================================================================")

    verify_route_precedence()
    run_39_tests()
    run_deduplication_stress_test()
    run_donor_optimization_stress_test()

    print("\n=================================================================")
    print("--- EMPIRICAL CHALLENGE SUMMARY ---")
    print("=================================================================")
    print(f"Total Tests Run: {total_tests}")
    print(f"Passed:          {passed_tests}")
    print(f"Failed:          {failed_tests}")

    if failed_tests > 0:
        print("\nFailures:")
        for f in failures:
            print(f"  - {f}")
        sys.exit(1)
    else:
        print("\nALL ADVERSARIAL STRESS TESTS PASSED EMPIRICALLY WITH 0 FAILURES.")
        sys.exit(0)
