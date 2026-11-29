package com.avorasport.wear.data

import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.WearableListenerService

/** Empfängt neue Daten vom Handy, auch wenn die Uhr-App nicht geöffnet ist (für die Tile). */
class PhoneDataListenerService : WearableListenerService() {
    override fun onDataChanged(dataEvents: DataEventBuffer) {
        WearRepository.onDataChanged(applicationContext, dataEvents)
    }
}
