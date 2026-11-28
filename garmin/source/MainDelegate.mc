import Toybox.Lang;
import Toybox.WatchUi;

// Tippen / START-Taste: Menü „+250 ml“, „+500 ml“, „Aktualisieren“.
class MainDelegate extends WatchUi.BehaviorDelegate {

    var mView as MainView;

    function initialize(view as MainView) {
        BehaviorDelegate.initialize();
        mView = view;
    }

    function onSelect() as Boolean {
        return openMenu();
    }

    function onTap(event as WatchUi.ClickEvent) as Boolean {
        return openMenu();
    }

    function openMenu() as Boolean {
        if (Store.code() != null || Store.token() == null) {
            mView.refresh();
            return true;
        }
        var menu = new WatchUi.Menu2({ :title => WatchUi.loadResource(Rez.Strings.AppName) as String });
        menu.addItem(new WatchUi.MenuItem(WatchUi.loadResource(Rez.Strings.AddWater250) as String, null, :water250, null));
        menu.addItem(new WatchUi.MenuItem(WatchUi.loadResource(Rez.Strings.AddWater500) as String, null, :water500, null));
        menu.addItem(new WatchUi.MenuItem(WatchUi.loadResource(Rez.Strings.Refresh) as String, null, :refresh, null));
        WatchUi.pushView(menu, new MainMenuDelegate(mView), WatchUi.SLIDE_UP);
        return true;
    }
}

class MainMenuDelegate extends WatchUi.Menu2InputDelegate {

    var mView as MainView;

    function initialize(view as MainView) {
        Menu2InputDelegate.initialize();
        mView = view;
    }

    function onSelect(item as WatchUi.MenuItem) as Void {
        var id = item.getId();
        WatchUi.popView(WatchUi.SLIDE_DOWN);
        if (id == :water250) {
            mView.addWater(250);
        } else if (id == :water500) {
            mView.addWater(500);
        } else {
            mView.refresh();
        }
    }
}
