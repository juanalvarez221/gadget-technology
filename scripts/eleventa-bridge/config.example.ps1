# =============================================================================
# Copia como config.local.ps1 solo si no tenes uno. NO pongas el secret real aqui.
# =============================================================================

$GadgetSyncUrl = "https://gadgettechnology.com.co/api/cron/eleventa-sync"
$GadgetSyncIpv4 = "2.25.93.174"
$CronSecret = "PEGAR_CRON_SECRET_LARGO_AQUI"

$EleventaFdbPath = "C:\Program Files (x86)\AbarrotesPDV\db\PDVDATA.FDB"
$EleventaFbUser = "SYSDBA"
$EleventaFbPassword = "masterkey"
$EleventaFbClientDll = "C:\Program Files (x86)\Firebird\Firebird_2_5\bin\fbclient.dll"

$SyncIntervalMinutes = 30
$InboxDir = "C:\GadgetSync\inbox"
$LogRetentionDays = 14
