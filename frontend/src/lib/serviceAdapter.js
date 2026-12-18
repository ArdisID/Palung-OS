import api from '@/lib/api'
import { generateRedistributionRecommendations } from '@/lib/mcdsEngine'
import {
  classifyExpiryRisk,
  classifyStockHealth,
  computeDOI,
  daysToExpiry,
} from '@/lib/utils'
import { INITIAL_SEED } from '@/mock/seedData'

export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'
const SIM_DB_KEY = 'palung-sim-db-v1'

function cloneSeed() {
  return JSON.parse(JSON.stringify(INITIAL_SEED))
}

function sanitizeUser(user) {
  if (!user) return null
  const { temp_password: _omitted, ...safeUser } = user
  return safeUser
}

function loadSimDb() {
  try {
    const raw = localStorage.getItem(SIM_DB_KEY)
    if (!raw) {
      const initial = cloneSeed()
      localStorage.setItem(SIM_DB_KEY, JSON.stringify(initial))
      return initial
    }
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed?.users)) {
      parsed.users = parsed.users.map((u) => {
        const seedMatch = INITIAL_SEED.users.find((s) => s.id === u.id)
        return {
          ...u,
          nip_sipa: u.nip_sipa ?? seedMatch?.nip_sipa ?? '-',
          is_active: u.is_active ?? seedMatch?.is_active ?? true,
          deactivated_at:
            u.deactivated_at !== undefined ? u.deactivated_at : (seedMatch?.deactivated_at ?? null),
          provisioned_by:
            u.provisioned_by !== undefined ? u.provisioned_by : (seedMatch?.provisioned_by ?? null),
          must_change_password:
            u.must_change_password ?? seedMatch?.must_change_password ?? false,
        }
      })
    }
    return parsed
  } catch {
    return cloneSeed()
  }
}

function saveSimDb(db) {
  try {
    localStorage.setItem(SIM_DB_KEY, JSON.stringify(db))
  } catch {
    // Abaikan kegagalan storage kuota di mode privat browser
  }
}

export function resetSimulationDb() {
  const fresh = cloneSeed()
  saveSimDb(fresh)
  return fresh
}

// Delay kecil agar loading state terlihat alami saat simulasi tanpa terasa lambat.
const waitMock = (ms = 140) => new Promise((resolve) => setTimeout(resolve, ms))

function nextNumericId(items) {
  return items.length ? Math.max(...items.map((item) => item.id)) + 1 : 1
}

function appendAudit(db, { actor, action, entityType, entityId, oldValues, newValues }) {
  const log = {
    id: nextNumericId(db.auditLogs),
    actor_id: actor.id,
    actor_name: actor.name,
    actor_role: actor.role,
    action,
    entity_type: entityType,
    entity_id: String(entityId),
    old_values: oldValues,
    new_values: newValues,
    ip_address: '127.0.0.1 (Simulasi)',
    user_agent: navigator.userAgent.slice(0, 48),
    created_at: new Date().toISOString(),
  }
  db.auditLogs.unshift(log)
}

function enrichBatch(batch, db) {
  const medicine = db.medicines.find((m) => m.id === batch.medicine_id)
  const facility = db.facilities.find((f) => f.id === batch.facility_id)
  const availableQty = Math.max(0, batch.physical_qty - batch.reserved_qty)
  const daysLeft = daysToExpiry(batch.expiry_date)
  const doi = computeDOI(availableQty, batch.average_daily_usage)
  const healthStatus = classifyStockHealth(doi, daysLeft)
  const expiryRisk = classifyExpiryRisk(daysLeft)

  return {
    ...batch,
    medicine,
    facility,
    available_qty: availableQty,
    days_left: daysLeft,
    doi,
    health_status: healthStatus,
    expiry_risk: expiryRisk,
  }
}

export const authService = {
  async login({ email, password }) {
    if (!USE_MOCK) {
      const { data } = await api.post('/auth/login', { email, password })
      return data
    }
    await waitMock(180)
    const db = loadSimDb()
    const user = db.users.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase(),
    )
    if (!user || !password || password.length < 4) {
      throw new Error('Email tidak ditemukan atau kata sandi kurang dari 4 karakter.')
    }
    if (user.is_active === false) {
      throw new Error(
        'Akun petugas ini telah dinonaktifkan oleh Admin Dinkes. Hubungi Dinas Kesehatan untuk aktivasi ulang.',
      )
    }
    const expectedPassword = user.temp_password || 'palung2027'
    if (password !== expectedPassword) {
      throw new Error('Kata sandi tidak sesuai dengan kredensial akun.')
    }
    const facility = db.facilities.find((f) => f.id === user.facility_id) || null
    return {
      token: `sim-sanctum-token-${user.id}-${Date.now()}`,
      user: sanitizeUser(user),
      facility,
    }
  },

  async logout() {
    if (!USE_MOCK) {
      try {
        await api.post('/auth/logout')
      } catch {
        // Abaikan error jika sesi sudah kedaluwarsa di server.
      }
    }
  },

  async forgotPassword({ email }) {
    if (!USE_MOCK) {
      const { data } = await api.post('/auth/forgot-password', { email })
      return data
    }
    await waitMock(180)
    const db = loadSimDb()
    const normalizedEmail = email.trim().toLowerCase()
    const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail)
    if (!user) {
      throw new Error('Email tidak terdaftar pada sistem PALUNG-OS. Hubungi Admin Dinkes untuk pendaftaran akun.')
    }
    if (user.is_active === false) {
      throw new Error('Akun dinonaktifkan oleh Admin Dinas Kesehatan. Hubungi admin untuk mengaktifkan kembali akun Anda.')
    }
    const code = String(Math.floor(100000 + Math.random() * 900000))
    const nextTokens = { ...(db.password_reset_tokens || {}) }
    nextTokens[user.email.toLowerCase()] = {
      code,
      expiresAt: Date.now() + 15 * 60 * 1000,
    }
    db.password_reset_tokens = nextTokens
    appendAudit(db, {
      actor: user,
      action: 'PASSWORD_RESET_REQUESTED',
      entityType: 'users',
      entityId: String(user.id),
      oldValues: null,
      newValues: { email: user.email, delivery: 'local_preview' },
    })
    saveSimDb(db)
    return {
      message: 'Kode verifikasi 6 digit berhasil dibuat untuk mode simulasi.',
      email: user.email,
      expires_in_minutes: 15,
      dev_reset_code: code,
    }
  },

  async resetPassword({ email, code, password, password_confirmation }) {
    if (!USE_MOCK) {
      const { data } = await api.post('/auth/reset-password', {
        email,
        code,
        password,
        password_confirmation,
      })
      return data
    }
    await waitMock(180)
    const db = loadSimDb()
    const normalizedEmail = email.trim().toLowerCase()
    const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail)
    if (!user) {
      throw new Error('Akun dengan email tersebut tidak ditemukan.')
    }
    if (user.is_active === false) {
      throw new Error('Akun dinonaktifkan oleh Admin Dinas Kesehatan.')
    }
    const entry = db.password_reset_tokens?.[user.email.toLowerCase()]
    if (!entry) {
      throw new Error('Kode verifikasi tidak ditemukan atau sudah digunakan. Silakan minta kode baru.')
    }
    if (Date.now() > entry.expiresAt) {
      delete db.password_reset_tokens[user.email.toLowerCase()]
      saveSimDb(db)
      throw new Error('Kode verifikasi telah kedaluwarsa. Silakan minta kode baru.')
    }
    if (code.trim() !== entry.code) {
      throw new Error('Kode verifikasi tidak valid. Periksa kembali kode 6 digit Anda.')
    }
    if (!password || password.length < 8) {
      throw new Error('Kata sandi baru minimal 8 karakter.')
    }
    if (password !== password_confirmation) {
      throw new Error('Konfirmasi kata sandi tidak cocok.')
    }
    user.temp_password = password
    user.must_change_password = false
    delete db.password_reset_tokens[user.email.toLowerCase()]
    appendAudit(db, {
      actor: user,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'users',
      entityId: String(user.id),
      oldValues: null,
      newValues: { email: user.email, tokens_revoked: true },
    })
    saveSimDb(db)
    return {
      message: 'Kata sandi berhasil diperbarui. Silakan masuk menggunakan kata sandi baru Anda.',
    }
  },

  async updateProfile(userId, updates) {
    if (!USE_MOCK) {
      const { data } = await api.patch('/auth/profile', updates)
      return data
    }
    await waitMock(160)
    const db = loadSimDb()
    const target = db.users.find((u) => u.id === userId)
    if (!target) throw new Error('Data pengguna tidak ditemukan.')

    const normalizedEmail = updates.email?.trim().toLowerCase()
    if (normalizedEmail) {
      const conflict = db.users.find(
        (u) => u.id !== userId && u.email.toLowerCase() === normalizedEmail,
      )
      if (conflict) {
        throw new Error('Alamat email sudah digunakan oleh akun fasilitas lain.')
      }
    }

    const oldValues = {
      name: target.name,
      title: target.title,
      email: target.email,
      phone: target.phone || null,
      work_shift: target.work_shift || null,
      avatar_theme: target.avatar_theme || 'civic_blue',
      has_custom_avatar: Boolean(target.avatar_url),
    }

    target.name = updates.name.trim()
    target.title = updates.title.trim()
    target.email = normalizedEmail || target.email
    target.phone = updates.phone?.trim() || ''
    target.work_shift = updates.work_shift?.trim() || ''
    target.avatar_theme = updates.avatar_theme || 'civic_blue'
    target.avatar_initials = updates.avatar_initials?.trim().toUpperCase().slice(0, 2) || ''
    target.avatar_url = updates.avatar_url || null

    appendAudit(db, {
      actor: target,
      action: 'PROFILE_UPDATED',
      entityType: 'users',
      entityId: String(target.id),
      oldValues,
      newValues: {
        name: target.name,
        title: target.title,
        email: target.email,
        phone: target.phone || null,
        work_shift: target.work_shift || null,
        avatar_theme: target.avatar_theme,
        has_custom_avatar: Boolean(target.avatar_url),
      },
    })

    saveSimDb(db)
    return sanitizeUser(target)
  },
}

export const dashboardService = {
  async getSummary(user) {
    if (!USE_MOCK) {
      const { data } = await api.get('/dashboard/summary')
      return data
    }
    await waitMock()
    const db = loadSimDb()
    const batches = db.medicineBatches
      .map((b) => enrichBatch(b, db))
      .filter((b) => (user?.role === 'apoteker' ? b.facility_id === user.facility_id : true))

    const criticalCount = batches.filter((b) => b.health_status === 'kritis').length
    const expiringSoonCount = batches.filter((b) => b.days_left <= 90).length
    const activeRedistributions = db.redistributionRequests.filter((r) =>
      ['requested', 'approved', 'in_transit'].includes(r.status),
    ).length
    const completedSavedUnits = db.redistributionRequests
      .filter((r) => r.status === 'completed')
      .reduce((sum, r) => sum + (r.approved_qty || 0), 0)

    return {
      criticalCount,
      expiringSoonCount,
      activeRedistributions,
      completedSavedUnits,
      totalBatches: batches.length,
    }
  },

  async getMapData() {
    if (!USE_MOCK) {
      const { data } = await api.get('/dashboard/map')
      return data
    }
    await waitMock()
    const db = loadSimDb()
    const enrichedBatches = db.medicineBatches.map((b) => enrichBatch(b, db))

    const facilities = db.facilities
      .filter((f) => f.type === 'puskesmas')
      .map((facility) => {
        const facBatches = enrichedBatches.filter((b) => b.facility_id === facility.id)
        const criticalBatches = facBatches.filter((b) => b.health_status === 'kritis')
        const warningBatches = facBatches.filter((b) => b.health_status === 'waspada')
        const surplusBatches = facBatches.filter((b) => b.health_status === 'surplus')

        let overallStatus = 'aman'
        if (criticalBatches.length > 0) overallStatus = 'kritis'
        else if (warningBatches.length > 0) overallStatus = 'waspada'
        else if (surplusBatches.length > 0) overallStatus = 'surplus'

        const lowestDoi = facBatches.length
          ? Math.min(...facBatches.map((b) => b.doi))
          : 0

        return {
          ...facility,
          overall_status: overallStatus,
          lowest_doi: lowestDoi,
          critical_count: criticalBatches.length,
          warning_count: warningBatches.length,
          surplus_count: surplusBatches.length,
          batches: facBatches,
        }
      })

    const activeRoutes = db.redistributionRequests
      .filter((r) => ['requested', 'approved', 'in_transit'].includes(r.status))
      .map((req) => {
        const donor = db.facilities.find((f) => f.id === req.donor_facility_id)
        const receiver = db.facilities.find((f) => f.id === req.receiver_facility_id)
        const medicine = db.medicines.find((m) => m.id === req.medicine_id)
        return {
          ...req,
          donor,
          receiver,
          medicine,
        }
      })

    return { facilities, activeRoutes }
  },
}

export const inventoryService = {
  async getBatches(facilityId = null) {
    if (!USE_MOCK) {
      const { data } = await api.get('/inventory/batches', {
        params: facilityId ? { facility_id: facilityId } : undefined,
      })
      return data
    }
    await waitMock()
    const db = loadSimDb()
    return db.medicineBatches
      .filter((b) => (facilityId ? b.facility_id === facilityId : true))
      .map((b) => enrichBatch(b, db))
      .sort((a, b) => a.doi - b.doi)
  },

  async createBatch(payload, actor) {
    if (!USE_MOCK) {
      const { data } = await api.post('/inventory/batches', payload)
      return data
    }
    await waitMock(180)
    const db = loadSimDb()

    const newBatch = {
      id: nextNumericId(db.medicineBatches),
      facility_id: actor.facility_id,
      medicine_id: Number(payload.medicine_id),
      batch_number: payload.batch_number.trim().toUpperCase(),
      expiry_date: payload.expiry_date,
      physical_qty: Number(payload.physical_qty),
      reserved_qty: 0,
      average_daily_usage: Number(payload.average_daily_usage),
      input_source: payload.input_source || 'manual',
      packaging_image_url: payload.packaging_image_url || null,
      created_at: new Date().toISOString().slice(0, 10),
    }

    db.medicineBatches.unshift(newBatch)

    db.stockMovements.unshift({
      id: nextNumericId(db.stockMovements),
      batch_id: newBatch.id,
      facility_id: newBatch.facility_id,
      movement_type: 'in_procurement',
      quantity_change: newBatch.physical_qty,
      balance_after: newBatch.physical_qty,
      reference_type: newBatch.input_source,
      reference_id: newBatch.batch_number,
      actor_id: actor.id,
      created_at: new Date().toISOString(),
    })

    appendAudit(db, {
      actor,
      action:
        newBatch.input_source === 'ocr_verified'
          ? 'BATCH_OCR_VERIFIED_CREATED'
          : 'BATCH_MANUAL_CREATED',
      entityType: 'medicine_batches',
      entityId: newBatch.batch_number,
      oldValues: null,
      newValues: {
        batch_number: newBatch.batch_number,
        expiry_date: newBatch.expiry_date,
        physical_qty: newBatch.physical_qty,
        input_source: newBatch.input_source,
      },
    })

    saveSimDb(db)
    return enrichBatch(newBatch, db)
  },
}

export const redistributionService = {
  async getRecommendations(receiverFacilityId) {
    if (!USE_MOCK) {
      const { data } = await api.get('/redistribution/recommendations')
      return data
    }
    await waitMock()
    const db = loadSimDb()
    return generateRedistributionRecommendations({
      receiverFacilityId,
      facilities: db.facilities,
      medicines: db.medicines,
      batches: db.medicineBatches,
    })
  },

  async getRequests(facilityId = null) {
    if (!USE_MOCK) {
      const { data } = await api.get('/redistribution/requests')
      return data
    }
    await waitMock()
    const db = loadSimDb()
    return db.redistributionRequests
      .filter((r) =>
        facilityId
          ? r.donor_facility_id === facilityId || r.receiver_facility_id === facilityId
          : true,
      )
      .map((req) => {
        const delivery = db.deliveries.find((d) => d.redistribution_id === req.id) || null
        const requestedByUser = req.requested_by
          ? sanitizeUser(db.users.find((u) => u.id === req.requested_by))
          : null
        const approvedByUser = req.approved_by
          ? sanitizeUser(db.users.find((u) => u.id === req.approved_by))
          : null
        const courierUser = delivery
          ? sanitizeUser(db.users.find((u) => u.id === delivery.courier_id))
          : null

        return {
          ...req,
          donor: db.facilities.find((f) => f.id === req.donor_facility_id),
          receiver: db.facilities.find((f) => f.id === req.receiver_facility_id),
          medicine: db.medicines.find((m) => m.id === req.medicine_id),
          batch: db.medicineBatches.find((b) => b.id === req.batch_id),
          delivery,
          courier: courierUser,
          requested_by_name: requestedByUser?.name || 'Apoteker Penanggung Jawab',
          approved_by_name: approvedByUser?.name || 'Apoteker Penanggung Jawab',
        }
      })
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  },

  async createRequest({ recommendation, requestedQty, actor }) {
    if (!USE_MOCK) {
      const { data } = await api.post('/redistribution/requests', {
        donor_facility_id: recommendation.donorFacility.id,
        medicine_id: recommendation.medicine.id,
        batch_id: recommendation.donorBatch.id,
        requested_qty: requestedQty,
      })
      return data
    }
    await waitMock(180)
    const db = loadSimDb()
    const batch = db.medicineBatches.find((b) => b.id === recommendation.donorBatch.id)
    if (!batch) throw new Error('Batch donor tidak ditemukan.')

    const available = batch.physical_qty - batch.reserved_qty
    if (requestedQty <= 0 || requestedQty > available) {
      throw new Error('Jumlah pengajuan melebihi stok tersedia saat ini.')
    }

    const oldReserved = batch.reserved_qty
    batch.reserved_qty += requestedQty

    const reqId = nextNumericId(db.redistributionRequests)
    const requestCode = `RDT-2026-${String(reqId).padStart(4, '0')}`
    const newReq = {
      id: reqId,
      request_code: requestCode,
      donor_facility_id: recommendation.donorFacility.id,
      receiver_facility_id: actor.facility_id,
      medicine_id: recommendation.medicine.id,
      batch_id: batch.id,
      requested_qty: requestedQty,
      approved_qty: null,
      recommendation_score: recommendation.finalScore,
      score_breakdown: recommendation.scoreBreakdown,
      justification_text: recommendation.justificationText,
      distance_km: recommendation.distanceKm,
      estimated_minutes: recommendation.estimatedMinutes,
      status: 'requested',
      rejection_reason: null,
      requested_by: actor.id,
      approved_by: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    db.redistributionRequests.unshift(newReq)

    db.stockMovements.unshift({
      id: nextNumericId(db.stockMovements),
      batch_id: batch.id,
      facility_id: batch.facility_id,
      movement_type: 'reserve_lock',
      quantity_change: -requestedQty,
      balance_after: batch.physical_qty - batch.reserved_qty,
      reference_type: 'redistribution_request',
      reference_id: requestCode,
      actor_id: actor.id,
      created_at: new Date().toISOString(),
    })

    appendAudit(db, {
      actor,
      action: 'REDISTRIBUTION_REQUESTED',
      entityType: 'redistribution_requests',
      entityId: requestCode,
      oldValues: { reserved_qty: oldReserved, available_qty: available },
      newValues: {
        reserved_qty: batch.reserved_qty,
        available_qty: batch.physical_qty - batch.reserved_qty,
        status: 'requested',
      },
    })

    saveSimDb(db)
    return newReq
  },

  async respondRequest({ requestId, decision, approvedQty, rejectionReason, actor }) {
    if (!USE_MOCK) {
      const { data } = await api.patch(`/redistribution/requests/${requestId}/respond`, {
        decision,
        approved_qty: approvedQty,
        rejection_reason: rejectionReason,
      })
      return data
    }
    await waitMock(180)
    const db = loadSimDb()
    const req = db.redistributionRequests.find((r) => r.id === requestId)
    if (!req) throw new Error('Permintaan redistribusi tidak ditemukan.')
    if (req.status !== 'requested') {
      throw new Error('Status permintaan sudah diproses sebelumnya.')
    }

    const batch = db.medicineBatches.find((b) => b.id === req.batch_id)
    const medicine = db.medicines.find((m) => m.id === req.medicine_id)
    if (!batch) throw new Error('Batch obat terkait tidak ditemukan.')

    if (decision === 'reject') {
      if (!rejectionReason || rejectionReason.trim().length < 5) {
        throw new Error('Alasan penolakan wajib diisi minimal 5 karakter.')
      }
      const prevReserved = batch.reserved_qty
      batch.reserved_qty = Math.max(0, batch.reserved_qty - req.requested_qty)
      req.status = 'rejected'
      req.rejection_reason = rejectionReason.trim()
      req.approved_by = actor.id
      req.updated_at = new Date().toISOString()

      db.stockMovements.unshift({
        id: nextNumericId(db.stockMovements),
        batch_id: batch.id,
        facility_id: batch.facility_id,
        movement_type: 'reserve_release',
        quantity_change: req.requested_qty,
        balance_after: batch.physical_qty - batch.reserved_qty,
        reference_type: 'redistribution_request',
        reference_id: req.request_code,
        actor_id: actor.id,
        created_at: new Date().toISOString(),
      })

      appendAudit(db, {
        actor,
        action: 'REDISTRIBUTION_REJECTED',
        entityType: 'redistribution_requests',
        entityId: req.request_code,
        oldValues: { status: 'requested', reserved_qty: prevReserved },
        newValues: {
          status: 'rejected',
          reserved_qty: batch.reserved_qty,
          rejection_reason: req.rejection_reason,
        },
      })

      saveSimDb(db)
      return req
    }

    // Approve penuh atau sebagian
    const finalApprovedQty = Number(approvedQty || req.requested_qty)
    if (finalApprovedQty <= 0 || finalApprovedQty > req.requested_qty) {
      throw new Error('Jumlah yang disetujui harus antara 1 dan jumlah pengajuan.')
    }

    const releasedDiff = req.requested_qty - finalApprovedQty
    if (releasedDiff > 0) {
      batch.reserved_qty = Math.max(0, batch.reserved_qty - releasedDiff)
      db.stockMovements.unshift({
        id: nextNumericId(db.stockMovements),
        batch_id: batch.id,
        facility_id: batch.facility_id,
        movement_type: 'reserve_release',
        quantity_change: releasedDiff,
        balance_after: batch.physical_qty - batch.reserved_qty,
        reference_type: 'redistribution_request',
        reference_id: req.request_code,
        actor_id: actor.id,
        created_at: new Date().toISOString(),
      })
    }

    req.status = 'approved'
    req.approved_qty = finalApprovedQty
    req.approved_by = actor.id
    req.updated_at = new Date().toISOString()

    const courier = db.users.find((u) => u.role === 'kurir')
    const token = String(Math.floor(100000 + Math.random() * 900000))
    const delivery = {
      id: nextNumericId(db.deliveries),
      redistribution_id: req.id,
      courier_id: courier ? courier.id : 4,
      handover_token: token,
      requires_cold_chain: medicine?.storage_condition === 'cold_chain_2_8c',
      picked_up_at: null,
      delivered_at: null,
      delivery_notes:
        medicine?.storage_condition === 'cold_chain_2_8c'
          ? 'Wajib Cool Box 2-8 derajat Celcius selama transit.'
          : 'Pastikan kemasan tersegel utuh saat serah terima.',
      status: 'assigned',
    }
    db.deliveries.unshift(delivery)

    appendAudit(db, {
      actor,
      action: 'REDISTRIBUTION_APPROVED',
      entityType: 'redistribution_requests',
      entityId: req.request_code,
      oldValues: { status: 'requested', approved_qty: null },
      newValues: {
        status: 'approved',
        approved_qty: finalApprovedQty,
        courier_assigned: courier?.name || 'Petugas Logistik',
      },
    })

    saveSimDb(db)
    return { request: req, delivery }
  },

  async cancelRequest({ requestId, reason, actor }) {
    if (!USE_MOCK) {
      const { data } = await api.patch(`/redistribution-requests/${requestId}/cancel`, {
        reason: reason?.trim(),
      })
      return data
    }
    await waitMock(180)
    const db = loadSimDb()
    const req = db.redistributionRequests.find((r) => r.id === requestId)
    if (!req) throw new Error('Pengajuan redistribusi tidak ditemukan.')
    if (!['requested', 'approved'].includes(req.status)) {
      throw new Error(
        'Pengajuan hanya dapat dibatalkan saat berstatus Menunggu Donor atau Siap Dijemput (sebelum diambil kurir).',
      )
    }
    if (!reason || reason.trim().length < 5) {
      throw new Error('Alasan pembatalan wajib diisi minimal 5 karakter.')
    }

    const batch = db.medicineBatches.find((b) => b.id === req.batch_id)
    if (!batch) throw new Error('Batch obat terkait tidak ditemukan.')

    const releaseQty =
      req.status === 'approved' ? Number(req.approved_qty ?? req.requested_qty) : Number(req.requested_qty)
    const prevReserved = batch.reserved_qty
    batch.reserved_qty = Math.max(0, batch.reserved_qty - releaseQty)

    const oldStatus = req.status
    const now = new Date().toISOString()
    req.status = 'cancelled'
    req.cancellation_reason = reason.trim()
    req.updated_at = now

    const delivery = db.deliveries.find((d) => d.redistribution_id === req.id) || null
    const prevDeliveryStatus = delivery ? delivery.status : null
    if (delivery) {
      delivery.status = 'cancelled'
    }

    db.stockMovements.unshift({
      id: nextNumericId(db.stockMovements),
      batch_id: batch.id,
      facility_id: batch.facility_id,
      movement_type: 'reserve_release',
      quantity_change: releaseQty,
      balance_after: batch.physical_qty - batch.reserved_qty,
      reference_type: 'redistribution_request',
      reference_id: req.request_code,
      actor_id: actor.id,
      created_at: now,
    })

    appendAudit(db, {
      actor,
      action: 'REDISTRIBUTION_CANCELLED',
      entityType: 'redistribution_requests',
      entityId: req.request_code,
      oldValues: {
        status: oldStatus,
        reserved_qty: prevReserved,
        delivery_status: prevDeliveryStatus,
      },
      newValues: {
        status: 'cancelled',
        reserved_qty: batch.reserved_qty,
        released_qty: releaseQty,
        delivery_status: delivery ? 'cancelled' : null,
        cancellation_reason: req.cancellation_reason,
      },
    })

    saveSimDb(db)
    return req
  },
}

export const courierService = {
  async getDeliveries() {
    if (!USE_MOCK) {
      const { data } = await api.get('/courier/deliveries')
      return data
    }
    await waitMock()
    const db = loadSimDb()
    return db.deliveries
      .map((delivery) => {
        const request = db.redistributionRequests.find(
          (r) => r.id === delivery.redistribution_id,
        )
        if (!request) return null
        return {
          ...delivery,
          request,
          donor: db.facilities.find((f) => f.id === request.donor_facility_id),
          receiver: db.facilities.find((f) => f.id === request.receiver_facility_id),
          medicine: db.medicines.find((m) => m.id === request.medicine_id),
          batch: db.medicineBatches.find((b) => b.id === request.batch_id),
        }
      })
      .filter(Boolean)
      .sort((a, b) => b.id - a.id)
  },

  async pickupDelivery({ deliveryId, actor }) {
    if (!USE_MOCK) {
      const { data } = await api.patch(`/courier/deliveries/${deliveryId}/pickup`)
      return data
    }
    await waitMock(160)
    const db = loadSimDb()
    const delivery = db.deliveries.find((d) => d.id === deliveryId)
    if (!delivery) throw new Error('Tugas pengiriman tidak ditemukan.')
    if (delivery.status !== 'assigned') {
      throw new Error('Pengiriman hanya bisa diambil saat berstatus Ditugaskan.')
    }

    const req = db.redistributionRequests.find((r) => r.id === delivery.redistribution_id)
    delivery.status = 'in_transit'
    delivery.picked_up_at = new Date().toISOString()
    if (req) {
      req.status = 'in_transit'
      req.updated_at = new Date().toISOString()
    }

    appendAudit(db, {
      actor,
      action: 'DELIVERY_PICKED_UP',
      entityType: 'deliveries',
      entityId: req?.request_code || String(delivery.id),
      oldValues: { status: 'assigned' },
      newValues: { status: 'in_transit', picked_up_at: delivery.picked_up_at },
    })

    saveSimDb(db)
    return delivery
  },

  async completeDelivery({ deliveryId, handoverToken, deliveryNotes, actor }) {
    if (!USE_MOCK) {
      const { data } = await api.post(`/courier/deliveries/${deliveryId}/complete`, {
        handover_token: handoverToken,
        delivery_notes: deliveryNotes,
      })
      return data
    }
    await waitMock(200)
    const db = loadSimDb()
    const delivery = db.deliveries.find((d) => d.id === deliveryId)
    if (!delivery) throw new Error('Tugas pengiriman tidak ditemukan.')
    if (delivery.status !== 'in_transit') {
      throw new Error('Konfirmasi serah terima hanya berlaku untuk pengiriman Dalam Perjalanan.')
    }
    if (handoverToken.trim() !== delivery.handover_token) {
      throw new Error('Kode serah terima 6-digit tidak cocok dengan token Apoteker penerima.')
    }

    const req = db.redistributionRequests.find((r) => r.id === delivery.redistribution_id)
    if (!req) throw new Error('Data permintaan redistribusi terkait tidak ditemukan.')

    const donorBatch = db.medicineBatches.find((b) => b.id === req.batch_id)
    if (!donorBatch) throw new Error('Batch donor tidak ditemukan.')

    const qty = req.approved_qty || req.requested_qty
    const prevDonorPhysical = donorBatch.physical_qty

    donorBatch.physical_qty = Math.max(0, donorBatch.physical_qty - qty)
    donorBatch.reserved_qty = Math.max(0, donorBatch.reserved_qty - qty)

    // Tambahkan batch identik pada gudang penerima
    const existingReceiverBatch = db.medicineBatches.find(
      (b) =>
        b.facility_id === req.receiver_facility_id &&
        b.medicine_id === req.medicine_id &&
        b.batch_number === donorBatch.batch_number,
    )

    if (existingReceiverBatch) {
      existingReceiverBatch.physical_qty += qty
    } else {
      const receiverSample = db.medicineBatches.find(
        (b) => b.facility_id === req.receiver_facility_id && b.medicine_id === req.medicine_id,
      )
      db.medicineBatches.unshift({
        id: nextNumericId(db.medicineBatches),
        facility_id: req.receiver_facility_id,
        medicine_id: req.medicine_id,
        batch_number: donorBatch.batch_number,
        expiry_date: donorBatch.expiry_date,
        physical_qty: qty,
        reserved_qty: 0,
        average_daily_usage: receiverSample?.average_daily_usage || 10,
        input_source: 'redistribution',
        packaging_image_url: null,
        created_at: new Date().toISOString().slice(0, 10),
      })
    }

    delivery.status = 'delivered'
    delivery.delivered_at = new Date().toISOString()
    if (deliveryNotes?.trim()) {
      delivery.delivery_notes = deliveryNotes.trim()
    }
    req.status = 'completed'
    req.updated_at = new Date().toISOString()

    db.stockMovements.unshift(
      {
        id: nextNumericId(db.stockMovements),
        batch_id: donorBatch.id,
        facility_id: req.donor_facility_id,
        movement_type: 'transfer_out',
        quantity_change: -qty,
        balance_after: donorBatch.physical_qty - donorBatch.reserved_qty,
        reference_type: 'redistribution_request',
        reference_id: req.request_code,
        actor_id: actor.id,
        created_at: new Date().toISOString(),
      },
      {
        id: nextNumericId(db.stockMovements) + 1,
        batch_id: donorBatch.id,
        facility_id: req.receiver_facility_id,
        movement_type: 'transfer_in',
        quantity_change: qty,
        balance_after: qty,
        reference_type: 'redistribution_request',
        reference_id: req.request_code,
        actor_id: actor.id,
        created_at: new Date().toISOString(),
      },
    )

    appendAudit(db, {
      actor,
      action: 'DELIVERY_COMPLETED',
      entityType: 'redistribution_requests',
      entityId: req.request_code,
      oldValues: { status: 'in_transit', donor_physical_qty: prevDonorPhysical },
      newValues: {
        status: 'completed',
        donor_physical_qty: donorBatch.physical_qty,
        transferred_qty: qty,
        handover_verified: true,
      },
    })

    saveSimDb(db)
    return delivery
  },
}

export const auditService = {
  async getLogs() {
    if (!USE_MOCK) {
      const { data } = await api.get('/audit-logs')
      return data
    }
    await waitMock()
    const db = loadSimDb()
    return db.auditLogs
  },
}

export const masterDataService = {
  async getOverview() {
    if (!USE_MOCK) {
      const [facilitiesRes, medicinesRes] = await Promise.all([
        api.get('/facilities'),
        api.get('/medicines'),
      ])
      return {
        facilities: facilitiesRes.data,
        medicines: medicinesRes.data,
      }
    }
    await waitMock()
    const db = loadSimDb()
    return {
      facilities: db.facilities,
      medicines: db.medicines,
    }
  },
}

export const publicService = {
  async getOverview() {
    if (!USE_MOCK) {
      const { data } = await api.get('/public/overview')
      return data
    }
    const db = loadSimDb()
    return {
      facilities: db.facilities,
      medicines: db.medicines,
      medicineBatches: db.medicineBatches,
      redistributionRequests: db.redistributionRequests,
      auditCount: db.auditLogs.length,
    }
  },
}

export const userManagementService = {
  async getUsers() {
    if (!USE_MOCK) {
      const { data } = await api.get('/dinkes/users')
      return data
    }
    await waitMock()
    const db = loadSimDb()
    return db.users
      .filter((u) => u.role === 'apoteker' || u.role === 'kurir')
      .map((u) => ({
        ...sanitizeUser(u),
        facility: db.facilities.find((f) => f.id === u.facility_id) || null,
      }))
      .sort((a, b) => b.id - a.id)
  },

  async createUser({ name, email, nip_sipa, role, facility_id, temp_password, actor }) {
    if (!USE_MOCK) {
      const { data } = await api.post('/dinkes/users', {
        name,
        email,
        nip_sipa,
        role,
        facility_id: role === 'apoteker' ? Number(facility_id) : null,
        password: temp_password,
      })
      return data
    }
    await waitMock(180)
    const db = loadSimDb()
    const normalizedEmail = email.trim().toLowerCase()
    const duplicate = db.users.find((u) => u.email.toLowerCase() === normalizedEmail)
    if (duplicate) {
      throw new Error('Email dinas sudah terdaftar pada akun lain.')
    }
    if (!['apoteker', 'kurir'].includes(role)) {
      throw new Error('Role petugas hanya diperbolehkan apoteker atau kurir.')
    }
    if (!nip_sipa || nip_sipa.trim().length < 5) {
      throw new Error('NIP / Nomor SIPA minimal 5 karakter.')
    }
    if (!temp_password || temp_password.length < 8) {
      throw new Error('Kata sandi sementara minimal 8 karakter.')
    }

    const assignedFacilityId = role === 'apoteker' ? Number(facility_id) : null
    const facility =
      role === 'apoteker'
        ? db.facilities.find((f) => f.id === assignedFacilityId && f.type === 'puskesmas') || null
        : null

    if (role === 'apoteker' && !facility) {
      throw new Error('Pilih Puskesmas penempatan untuk Apoteker.')
    }

    const now = new Date().toISOString()
    const newUser = {
      id: nextNumericId(db.users),
      name: name.trim(),
      email: normalizedEmail,
      role,
      facility_id: assignedFacilityId,
      nip_sipa: nip_sipa.trim(),
      is_active: true,
      deactivated_at: null,
      provisioned_by: actor?.id ?? 1,
      must_change_password: true,
      temp_password,
      title: role === 'apoteker' ? 'Apoteker Penanggung Jawab' : 'Petugas Distribusi Logistik',
      created_at: now,
    }

    db.users.push(newUser)

    appendAudit(db, {
      actor: actor || { id: 1, name: 'Admin Dinkes', role: 'admin_dinkes' },
      action: 'USER_CREATED',
      entityType: 'users',
      entityId: `USR-${String(newUser.id).padStart(4, '0')}`,
      oldValues: null,
      newValues: {
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        nip_sipa: newUser.nip_sipa,
        facility_id: newUser.facility_id,
        is_active: true,
        provisioned_by: newUser.provisioned_by,
        must_change_password: true,
      },
    })

    saveSimDb(db)
    return {
      ...sanitizeUser(newUser),
      facility,
    }
  },

  async toggleUserStatus({ userId, isActive, actor }) {
    if (!USE_MOCK) {
      const { data } = await api.patch(`/dinkes/users/${userId}/status`, {
        is_active: isActive,
      })
      return data
    }
    await waitMock(160)
    const db = loadSimDb()
    const target = db.users.find((u) => u.id === userId)
    if (!target) {
      throw new Error('Akun petugas tidak ditemukan.')
    }
    if (target.role === 'admin_dinkes') {
      throw new Error('Akun otoritas Admin Dinkes tidak dapat dinonaktifkan dari daftar ini.')
    }

    const oldValues = {
      is_active: Boolean(target.is_active),
      deactivated_at: target.deactivated_at ?? null,
    }

    target.is_active = Boolean(isActive)
    target.deactivated_at = isActive ? null : new Date().toISOString()

    appendAudit(db, {
      actor: actor || { id: 1, name: 'Admin Dinkes', role: 'admin_dinkes' },
      action: isActive ? 'USER_REACTIVATED' : 'USER_DEACTIVATED',
      entityType: 'users',
      entityId: `USR-${String(target.id).padStart(4, '0')}`,
      oldValues,
      newValues: {
        is_active: target.is_active,
        deactivated_at: target.deactivated_at,
        name: target.name,
        email: target.email,
        role: target.role,
      },
    })

    saveSimDb(db)
    const facility = db.facilities.find((f) => f.id === target.facility_id) || null
    return {
      ...sanitizeUser(target),
      facility,
    }
  },
}
