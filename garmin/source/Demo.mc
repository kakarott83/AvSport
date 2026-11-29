import Toybox.Application;
import Toybox.Lang;

// Simulator-Beispieldaten (nur mit demo.jungle; monkey.jungle schließt sie aus).
// Im Demo-Build gehen keine Anfragen an den Server.
(:demo)
function isDemo() as Boolean {
    return true;
}

(:demo)
function seedDemo() as Void {
    Application.Storage.setValue("token", "demo");
    Store.saveSummary({
        "kcalEaten" => 1340, "kcalGoal" => 2250, "proteinG" => 92, "proteinGoalG" => 150,
        "waterMl" => 1500, "waterGoalMl" => 2600
    });
}

(:demo)
function demoPlans() as Array {
    return [
        { "id" => "p1", "title" => "4-Wochen Ganzkörper-Kraftplan", "circuit" => false,
          "days" => [{ "id" => "d1", "label" => "Tag A – Push" }, { "id" => "d2", "label" => "Tag B – Pull" }] },
        { "id" => "p2", "title" => "2-Wochen Oberkörper-Plan", "circuit" => true, "days" => [] }
    ];
}

(:demo)
function demoPlan() as Dictionary {
    return {
        "title" => "Oberkörper Kraft", "circuit" => false, "rounds" => 1, "restEx" => 15, "restRound" => 60,
        "exercises" => [
            { "name" => "Bankdrücken", "sets" => 4, "reps" => 10, "duration" => 0, "weight" => 42.5, "rest" => 90 },
            { "name" => "Unterarmstütz (Plank)", "sets" => 3, "reps" => 0, "duration" => 45, "weight" => 0, "rest" => 30 }
        ]
    };
}

(:nodemo)
function isDemo() as Boolean {
    return false;
}

(:nodemo)
function seedDemo() as Void {
}

(:nodemo)
function demoPlans() as Array {
    return [];
}

(:nodemo)
function demoPlan() as Dictionary {
    return {};
}
