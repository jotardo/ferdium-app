import { ipcRenderer } from 'electron';

import { v4 as uuidV4 } from 'uuid';

const debug = require('../preload-safe-debug')('Ferdium:Notifications');

export class NotificationsHandler {
  onNotify = (data: { title: string; options: any; notificationId: string }) =>
    data;

  displayNotification(title: string, options: any) {
    return new Promise(resolve => {
      debug('New notification', title, options);

      const notificationId = uuidV4();

      ipcRenderer.sendToHost(
        'notification',
        this.onNotify({
          title,
          options,
          notificationId,
        }),
      );

      ipcRenderer.once(`notification-onclick:${notificationId}`, () => {
        resolve(true);
      });
    });
  }
}

export const notificationsClassDefinition = `(() => {
// rewritten Notification monkey patch class name
// for clarity sake
class WrapNotification {
  
  static permission = 'granted';

  constructor(title = '', options = {}) {
    this._onclick = null;
    this._displayNotification(title, options);
  }

  _displayNotification(title, options) {
    window.ferdium
      .displayNotification(title, options)
      .then((value) => {  
        console.log("the notification promise is done?", value);
        if (this._onclick)
        {
          this._onclick();
        }
        
        // TODO: After several tries, we couldn't find a way to trigger the native notification onclick event.
        // This was needed so that user could go to the specific context when clicking on the notification (it only goes to the service now).
        // For now, we don't do anything here
      });
  }

  static requestPermission(cb) {
    if (typeof cb === 'function') {
      cb(WrapNotification.permission);
    }
    return Promise.resolve(WrapNotification.permission);
  }

  onNotify(data) {
    return data;
  }

  close() {
    if (this._notification) {
      this._notification = null;
      this._onclick = null
    }
  }

  // monkey-patching the setter for onclick
  set onclick(callback) {
    console.log(callback);
    this._onclick = callback;
  }
}

  const OriginalNotification = window.Notification;
  Object.setPrototypeOf(WrapNotification.prototype, OriginalNotification.prototype);
  window.Notification = WrapNotification;

  // some sites use service workers for notifications, but electron doesn't support this
  // this is a monkey patch to redirect them to window.Notification instead
  window.ServiceWorkerRegistration.prototype.showNotification = function (
    title = '',
    options = {},
  ) {
    // passing all of options causes notifications to only appear sometimes
    // but the only option that actually matters is body
    new WrapNotification(title, { body: options.body });
  };
})();`;
