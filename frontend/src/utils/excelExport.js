import * as XLSX from 'xlsx'
import { formatDate } from './helpers'

/**
 * Utility to export JSON data to an XLSX workbook and trigger browser download
 * @param {Array<Object>} data - Array of flattened JS objects
 * @param {string} fileName - Destination file name without extension
 * @param {string} sheetName - Sheet tab name
 */
export const exportToExcel = (data, fileName = 'PawHub_Export', sheetName = 'Data') => {
  if (!data || data.length === 0) {
    throw new Error('No data available to export')
  }

  const worksheet = XLSX.utils.json_to_sheet(data)
  
  // Set automatic column widths
  const colWidths = Object.keys(data[0] || {}).map(key => {
    const maxValLen = Math.max(
      ...data.map(row => String(row[key] ?? '').length),
      key.length
    )
    return { wch: Math.min(Math.max(maxValLen + 3, 10), 50) }
  })
  worksheet['!cols'] = colWidths

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.substring(0, 31))

  const timestamp = new Date().toISOString().slice(0, 10)
  XLSX.writeFile(workbook, `${fileName}_${timestamp}.xlsx`)
}

/**
 * Utility to export JSON data to a CSV file and trigger browser download
 * @param {Array<Object>} data - Array of flattened JS objects
 * @param {string} fileName - Destination file name without extension
 */
export const exportToCSV = (data, fileName = 'PawHub_Export') => {
  if (!data || data.length === 0) {
    throw new Error('No data available to export')
  }

  const worksheet = XLSX.utils.json_to_sheet(data)
  const csv = XLSX.utils.sheet_to_csv(worksheet)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const timestamp = new Date().toISOString().slice(0, 10)
  const a = document.createElement('a')
  a.href = url
  a.download = `${fileName}_${timestamp}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

/**
 * Utility to export multiple sheets into a single unified Excel report
 * @param {Object} sheetsMap - Map of { SheetName: dataArray }
 * @param {string} fileName - Destination file name without extension
 */
export const exportMultiSheetExcel = (sheetsMap, fileName = 'PawHub_Master_Report') => {
  const workbook = XLSX.utils.book_new()
  let hasSheets = false

  Object.entries(sheetsMap).forEach(([sheetName, sheetData]) => {
    if (Array.isArray(sheetData) && sheetData.length > 0) {
      const worksheet = XLSX.utils.json_to_sheet(sheetData)
      const colWidths = Object.keys(sheetData[0] || {}).map(key => {
        const maxValLen = Math.max(
          ...sheetData.map(row => String(row[key] ?? '').length),
          key.length
        )
        return { wch: Math.min(Math.max(maxValLen + 3, 10), 45) }
      })
      worksheet['!cols'] = colWidths
      XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.substring(0, 31))
      hasSheets = true
    }
  })

  if (!hasSheets) {
    throw new Error('No dataset available to generate report')
  }

  const timestamp = new Date().toISOString().slice(0, 10)
  XLSX.writeFile(workbook, `${fileName}_${timestamp}.xlsx`)
}

/**
 * Formatters for specific platform datasets
 */
export const formatUsersForExport = (users = []) => {
  return users.map((u, i) => ({
    'SL': i + 1,
    'User ID': u.id,
    'Username': u.username || '—',
    'Email Address': u.email || '—',
    'Role': (u.role || 'owner').toUpperCase(),
    'Phone': u.phone || '—',
    'Location': u.location || '—',
    'Identity Type': (u.identity_type || '').toUpperCase() || '—',
    'ID Document': u.identity_document ? 'Submitted' : 'Pending',
    'Online Status': u.is_online ? 'Online' : 'Offline',
    'Joined Date': formatDate(u.created_at) || '—'
  }))
}

export const formatSheltersForExport = (shelters = []) => {
  return shelters.map((s, i) => ({
    'SL': i + 1,
    'Shelter ID': s.id,
    'Shelter Name': s.name || '—',
    'Location': s.location || '—',
    'Contact Email': s.contact_email || '—',
    'Phone Number': s.phone || '—',
    'bKash Number': s.bkash_number || '—',
    'Capacity': s.capacity || 'Unlimited',
    'Verification Status': s.is_verified ? 'VERIFIED' : 'PENDING APPROVAL',
    'Registered Date': formatDate(s.created_at) || '—'
  }))
}

export const formatPetsForExport = (pets = []) => {
  return pets.map((p, i) => ({
    'SL': i + 1,
    'Pet ID': p.id,
    'Pet Name': p.name || '—',
    'Species': (p.pet_type || '').toUpperCase(),
    'Breed': p.breed || '—',
    'Age': p.age_display || `${p.age || 0} months`,
    'Gender': (p.gender || 'unknown').toUpperCase(),
    'Listing Type': (p.listing_type || 'adoption').toUpperCase(),
    'Price (BDT)': p.price > 0 ? Number(p.price) : 0,
    'Status': (p.status || 'available').toUpperCase(),
    'Location': p.location || '—',
    'Owner / Shelter': p.owner_name || p.shelter_name || 'PawHub User',
    'Created Date': formatDate(p.created_at) || '—'
  }))
}

export const formatProductsForExport = (products = []) => {
  return products.map((p, i) => ({
    'SL': i + 1,
    'SKU / ID': p.id,
    'Product Name': p.name || '—',
    'Category': (p.category || 'general').toUpperCase(),
    'Price (BDT)': Number(p.price || 0),
    'Stock Quantity': Number(p.stock || 0),
    'Stock Status': p.stock <= 0 ? 'OUT OF STOCK' : (p.stock < 5 ? 'LOW STOCK' : 'IN STOCK'),
    'Seller Name': p.seller_name || 'PawHub Seller',
    'Created Date': formatDate(p.created_at) || '—'
  }))
}

export const formatDoctorsForExport = (doctors = []) => {
  return doctors.map((d, i) => ({
    'SL': i + 1,
    'Doctor ID': d.doctor_id || d.id,
    'Doctor Name': d.full_name || '—',
    'Email Address': d.email || '—',
    'Specialization': d.specialization || 'General Practice',
    'BVC Reg Number': d.bvc_number || '—',
    'BVC Verified': d.is_bvc_verified ? 'YES' : 'PENDING',
    'Consultation Fee (BDT)': Number(d.consultation_fee || 0),
    'Emergency Fee (BDT)': Number(d.emergency_fee || 0),
    'Clinic Name': d.clinic_name || '—'
  }))
}

export const formatComplaintsForExport = (complaints = []) => {
  return complaints.map((c, i) => ({
    'SL': i + 1,
    'Ticket ID': c.id,
    'Subject': c.subject || '—',
    'Description': c.description || '—',
    'Status': (c.status || 'PENDING').toUpperCase(),
    'Admin Reply': c.admin_reply || '—',
    'Filed Date': formatDate(c.created_at) || '—'
  }))
}

export const formatPrescriptionsForExport = (prescriptions = []) => {
  return prescriptions.map((p, i) => ({
    'SL': i + 1,
    'Rx ID': p.prescription_id || p.id,
    'Doctor': p.doctor_details?.full_name || '—',
    'Patient': p.owner_details?.full_name || '—',
    'Pet Name': p.pet_name || '—',
    'Pet Species': (p.pet_type || '').toUpperCase(),
    'Diagnosis': p.diagnosis || '—',
    'Issued Date': formatDate(p.created_at) || '—'
  }))
}

export const formatEmergenciesForExport = (emergencies = []) => {
  return emergencies.map((e, i) => ({
    'SL': i + 1,
    'Case ID': e.id,
    'Patient Name': e.patient_name || '—',
    'Assigned Doctor': e.doctor_details?.full_name || 'Unassigned',
    'Case Status': (e.status || 'pending').toUpperCase(),
    'Payment Status': (e.payment_status || 'pending').toUpperCase(),
    'Emergency Fee (BDT)': Number(e.amount || 0),
    'Requested Date': formatDate(e.created_at) || '—'
  }))
}

export const formatBootcampsForExport = (bootcamps = []) => {
  return bootcamps.map((b, i) => ({
    'SL': i + 1,
    'Bootcamp ID': b.id,
    'Title': b.title || '—',
    'Shelter': b.shelter_detail?.name || b.shelter_name || '—',
    'Event Type': (b.bootcamp_type || '').toUpperCase(),
    'Timeline Status': (b.status || 'upcoming').toUpperCase(),
    'Location': b.location || '—',
    'Start Time': formatDate(b.start_date) || '—',
    'End Time': formatDate(b.end_date) || '—',
    'Duration': b.duration_display || '—',
    'Pricing Type': b.is_paid ? 'PAID' : 'FREE',
    'Price (BDT)': b.is_paid ? Number(b.price || 0) : 0,
    'Seat Capacity': Number(b.capacity || 0),
    'Enrolled Participants': Number(b.enrolled_count || 0),
    'Available Seats': Number(b.available_seats ?? Math.max(0, (b.capacity || 0) - (b.enrolled_count || 0))),
    'Estimated Revenue (BDT)': Number(b.total_revenue || (b.is_paid ? (Number(b.price || 0) * Number(b.enrolled_count || 0)) : 0)),
    'Created Date': formatDate(b.created_at) || '—'
  }))
}

export const formatOrdersForExport = (orders = []) => {
  return orders.map((o, i) => ({
    'SL': i + 1,
    'Order ID': o.custom_id || o.id,
    'Customer': o.user?.username || o.user?.email || 'Customer',
    'Customer Phone': o.contact_phone || '—',
    'Delivery Address': o.home_address || '—',
    'Order Status': (o.status || 'pending').toUpperCase(),
    'Payment Status': (o.payment_status || 'unpaid').toUpperCase(),
    'Items Count': o.items?.length || 0,
    'Discount (BDT)': Number(o.discount_amount || 0),
    'Total Amount (BDT)': Number(o.total_amount || 0),
    'Order Date': formatDate(o.created_at) || '—'
  }))
}


