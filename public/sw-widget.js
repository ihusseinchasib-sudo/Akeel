// Akeel PWA Widget Service Worker Integration
// Handles Chromium Widget API lifecycle: widgetinstall, widgetresume, widgetclick

self.addEventListener('widgetinstall', (event) => {
  event.waitUntil(updateWidgetState(event.widget));
});

self.addEventListener('widgetresume', (event) => {
  event.waitUntil(updateWidgetState(event.widget));
});

self.addEventListener('widgetclick', (event) => {
  if (event.action === 'openApp' || !event.action) {
    event.waitUntil(
      clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
        if (windowClients && windowClients.length > 0) {
          return windowClients[0].focus();
        } else {
          return clients.openWindow('/');
        }
      })
    );
  }
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'UPDATE_WIDGET_DATA') {
    const payload = event.data.data;
    if (self.widgets && typeof self.widgets.updateByTag === 'function') {
      self.widgets.updateByTag('akeel-calorie-widget', {
        data: JSON.stringify(payload),
      }).catch((err) => {
        console.warn('[SW Widget] updateByTag error:', err);
      });
    }
  }
});

async function updateWidgetState(widget) {
  try {
    const tag = widget?.definition?.tag || 'akeel-calorie-widget';
    // Default fallback data if cache not yet populated
    const data = {
      title: 'إجمالي سعرات اليوم',
      formattedDateLabel: 'اليوم',
      totalCalories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      updatedAt: new Date().toLocaleTimeString('ar-IQ'),
    };

    if (self.widgets && typeof self.widgets.updateByTag === 'function') {
      await self.widgets.updateByTag(tag, {
        data: JSON.stringify(data),
      });
    }
  } catch (err) {
    console.warn('[SW Widget] Error updating widget state:', err);
  }
}
