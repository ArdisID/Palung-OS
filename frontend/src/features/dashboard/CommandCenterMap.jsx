import 'leaflet/dist/leaflet.css'
import { useEffect } from 'react'
import {
  CircleMarker,
  MapContainer,
  Polyline,
  Popup,
  TileLayer,
  Tooltip as LeafletTooltip,
  useMap,
} from 'react-leaflet'
import { cn, STATUS_META } from '@/lib/utils'

function MapFocusUpdater({ selectedFacility }) {
  const map = useMap()

  useEffect(() => {
    if (selectedFacility) {
      map.flyTo([selectedFacility.latitude, selectedFacility.longitude], 13, {
        duration: 0.4,
      })
    }
  }, [selectedFacility, map])

  return null
}

export default function CommandCenterMap({
  facilities,
  activeRoutes,
  selectedFacilityId,
  onSelectFacility,
  containerClassName = 'h-[360px] rounded-lg sm:h-[440px]',
}) {
  const selectedFacility = facilities.find((f) => f.id === selectedFacilityId) || null

  return (
    <div
      className={cn(
        'relative w-full overflow-hidden border border-slate-200',
        containerClassName,
      )}
    >
      <MapContainer
        center={[-7.012, 110.416]}
        zoom={12}
        scrollWheelZoom={false}
        className="h-full w-full z-10"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapFocusUpdater selectedFacility={selectedFacility} />

        {activeRoutes.map((route) => {
          if (!route.donor || !route.receiver) return null
          return (
            <Polyline
              key={route.id}
              positions={[
                [route.donor.latitude, route.donor.longitude],
                [route.receiver.latitude, route.receiver.longitude],
              ]}
              pathOptions={{
                color: '#0D6B64',
                weight: 3,
                dashArray: '6 6',
              }}
            >
              <Popup>
                <div className="flex flex-col gap-1 text-xs">
                  <div className="font-mono font-semibold text-slate-900">
                    {route.request_code}
                  </div>
                  <div>
                    {route.medicine?.generic_name} ({route.approved_qty || route.requested_qty}{' '}
                    {route.medicine?.unit})
                  </div>
                  <div className="text-slate-600">
                    {route.donor.name} ke {route.receiver.name}
                  </div>
                </div>
              </Popup>
            </Polyline>
          )
        })}

        {facilities.map((facility) => {
          const meta = STATUS_META[facility.overall_status] || STATUS_META.aman
          const isSelected = facility.id === selectedFacilityId

          return (
            <CircleMarker
              key={facility.id}
              center={[facility.latitude, facility.longitude]}
              radius={isSelected ? 13 : 10}
              pathOptions={{
                color: isSelected ? '#0F172A' : '#FFFFFF',
                weight: isSelected ? 3 : 2,
                fillColor: meta.hex,
                fillOpacity: 0.92,
              }}
              eventHandlers={{
                click: () => onSelectFacility(facility.id),
              }}
            >
              <LeafletTooltip direction="top" offset={[0, -8]} opacity={0.96}>
                <div className="font-sans text-xs">
                  <div className="font-semibold text-slate-900">{facility.name}</div>
                  <div className="font-mono text-[11px] text-slate-700">
                    {meta.label} &middot; DOI {facility.lowest_doi} hr
                  </div>
                </div>
              </LeafletTooltip>
              <Popup>
                <div className="flex flex-col gap-1 text-xs">
                  <div className="font-semibold text-slate-900">{facility.name}</div>
                  <div>
                    Status: <strong>{meta.label}</strong> (DOI terendah {facility.lowest_doi} hr)
                  </div>
                  <div className="text-slate-600">{facility.district}</div>
                </div>
              </Popup>
            </CircleMarker>
          )
        })}
      </MapContainer>
    </div>
  )
}
