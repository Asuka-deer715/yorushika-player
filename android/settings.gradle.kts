pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        // Hosted CI encountered repeated 429 responses downloading this large,
        // pinned Robolectric test dependency. Google's documented Central mirror
        // is restricted to this module; local builds keep the usual repos.
        if (System.getenv("GITHUB_ACTIONS") == "true") {
            exclusiveContent {
                forRepository {
                    maven {
                        name = "GoogleMavenCentralMirror"
                        url = uri("https://maven-central.storage-download.googleapis.com/maven2/")
                    }
                }
                filter { includeModule("org.robolectric", "nativeruntime-dist-compat") }
            }
        }
        mavenCentral()
    }
}

rootProject.name = "YorushikaPlayer"
include(":app")
