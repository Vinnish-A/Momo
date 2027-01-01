# Read one UTF-8 JSON request on stdin. No player text goes in the command line.
$ErrorActionPreference = 'Stop'
$reader = [System.IO.StreamReader]::new([Console]::OpenStandardInput(), [Text.Encoding]::UTF8)
$job = $reader.ReadToEnd() | ConvertFrom-Json
$null = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType=WindowsRuntime]
$null = [Windows.UI.Notifications.ScheduledToastNotification, Windows.UI.Notifications, ContentType=WindowsRuntime]
$null = [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType=WindowsRuntime]
if ($job.xml) {
    $doc = [Windows.Data.Xml.Dom.XmlDocument]::new()
    $doc.LoadXml($job.xml)
    $item = [Windows.UI.Notifications.ScheduledToastNotification]::new($doc, [DateTimeOffset]::FromUnixTimeMilliseconds($job.at))
    $item.Tag = $job.tag
    $item.Group = 'Notifications'
}
if ($job.validateOnly) {
    if ($item.Tag -ne $job.tag -or $item.DeliveryTime.ToUnixTimeMilliseconds() -ne $job.at) { throw 'Invalid toast' }
    return
}
$notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($job.app)
foreach ($entry in $notifier.GetScheduledToastNotifications()) {
    if ($entry.Tag -eq $job.tag) { $notifier.RemoveFromSchedule($entry) }
}
if ($job.xml) {
    if ($notifier.Setting -ne 'Enabled') { throw 'Notifications disabled' }
    $notifier.AddToSchedule($item)
}
