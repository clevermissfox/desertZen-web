document.addEventListener("DOMContentLoaded", () => {
  // MARK: DOM ELEMENTS
  // player elements
  const audioWrapper = document.getElementById("custom-audio-player");
  const activeAudioImg = audioWrapper.querySelector("[data-activeaudioimg]");
  const activeAudioTitle = audioWrapper.querySelector("[data-activetitle] h2");
  const activeAudioTerms = audioWrapper.querySelector("[data-activeterms]");
  const btnPlayPause = audioWrapper.querySelector("#btn_play-audio-player");
  const btnPrev = audioWrapper.querySelector("#btn_prev-audio-player");
  const btnNext = audioWrapper.querySelector("#btn_next-audio-player");
  const audioEl = document.querySelector("#audio-el audio");
  const progressEl = audioWrapper.querySelector("#progress");
  const currentTimeEl = audioWrapper.querySelector("#current-time");
  const totalTimeEl = audioWrapper.querySelector("#total-time");

  // playlist elements
  const playlist = audioWrapper.querySelector("#playlist");
  const playlistEl = playlist.querySelector("ul#playlist-list");
  const btnTogglePlaylist = audioWrapper.querySelector(
    "[data-btntoggleplaylist]"
  );
  const templatePlaylistItems = document.querySelector(
    "#template-playlist-item"
  );
  // playlist filter
  const playlistFiltersDetails = playlist.querySelector(
    "details#playlist-filter-component"
  ); // details that opens and closes
  const playlistFiltersForm = playlist.querySelector(
    "form#playlist-filter-form"
  ); // form that holds all the checkbox filters
  const btnPlaylistFiltersReset = playlistFiltersForm.querySelector(
    'button[data-action="reset"]'
  ); // btn that resets all the filters
  const playlistFiltersWrappers = playlist.querySelectorAll(
    ".playlist-filter-group"
  ); // two elements; one holds all the categories filters and one holds the tags; they have a [data-filtertype]
  const templatePlaylistFilterItems = document.querySelector(
    "template#template-playlist-filter-item"
  ); // checkbox items

  // mini player
  const miniAudioPlayer = document.querySelector("#mini-audio-player");
  const miniPlayerBtn = document.querySelector(".mini-audio-toggle");

  // Loop Grid
  const meditationLoopGrid = document.querySelector("#meditation-loop-grid");
  const meditationLoopItems = document.querySelectorAll("[data-meditation-id]");

  // make a player that pops up in the corner to pause or play the  audio but should only appear if user scrolls down

  // MARK: GLOBAL VARIABLES
  const list = window.DesertZenGlobal.MEDITATION_DATA;
  const categoriesList = window.DesertZenGlobal.MEDITATION_CATEGORIES;
  const currentUserData = window.DesertZenGlobal.CURRENT_USER;

  const siteURL = window.DesertZenGlobal.SITE_URL;
  const SKIP_INTERVAL = 10; // seconds

  const urlParams = new URLSearchParams(window.location.search);
  const initialActiveID = urlParams.has("active-meditation")
    ? parseInt(urlParams.get("active-meditation"))
    : list.find((med) => med.is_active)?.id || list[0]?.id;

  let activeMeditationID = initialActiveID;
  let activeMeditation = getMeditationByID(activeMeditationID);

  let activeCategoryID = urlParams.has("active-category")
    ? parseInt(urlParams.get("active-category"))
    : categoriesList.find((cat) => cat.is_active)?.id || 0;
  let activeCategory = getCategoryByID(activeCategoryID);
  let isFirstLoad = true;
  let isLoading = true;

  //   console.log("list", list);
  //   console.log("categoriesList", categoriesList);

  if (!audioWrapper || !list?.length) return; // close IF missing player or list

  // on load:
  init();

  // MARK: EVENT LISTENERS
  btnTogglePlaylist?.addEventListener("click", togglePlaylistVisibility);

  // Keep aria-expanded in sync if popover is closed by clicking outside or Escape
  playlist.addEventListener("toggle", () => {
    const isOpen = playlist.matches(":popover-open");
    if (isOpen) {
      measurePopover();
    }

    btnTogglePlaylist.setAttribute("aria-expanded", isOpen);
  });

  // the form with all the checkboxes in the playlist
  playlistFiltersForm.addEventListener("input", (e) => {
    const { selectedCategoryIDs, selectedTagIDs } =
      getSelectedPlaylistFilterIDs();
    filterPlaylistItems(selectedCategoryIDs, selectedTagIDs);
    updateResetButtonState();
  }); // close input event

  playlistFiltersForm.addEventListener("reset", (e) => {
    setTimeout(() => {
      updateResetButtonState();
      filterPlaylistItems([], []);
    }, 0);
  }); // close reset event

  btnPlayPause?.addEventListener("click", togglePlayPause);
  miniPlayerBtn?.addEventListener("click", togglePlayPause);
  btnPrev.addEventListener("click", skipBackward);
  btnNext.addEventListener("click", skipForward);

  audioEl.addEventListener("loadedmetadata", function () {
    progressEl.max = audioEl.duration;
    progressEl.value = 0;
    progressEl.setAttribute("aria-valuemax", audioEl.duration);
    totalTimeEl.textContent = formatTime(audioEl.duration);
    totalTimeEl.dataset.duration = totalTimeEl.textContent;
    updateSliderCSS(0, audioEl.duration); // Fill at 0%
    updateMiniPlayerImg();
    //     console.log("event: loadedmetadata; isLoading:", isLoading);
  }); // close loadedmetadata

  audioEl.addEventListener("canplay", () => {
    isLoading = false;
    updateLoadingUI();
    //     console.log("event: canplay; isLoading:", isLoading);
  }); // close canplay

  // As audio plays, update slider and current time
  audioEl.addEventListener("timeupdate", function () {
    progressEl.value = audioEl.currentTime;
    progressEl.setAttribute("aria-valuenow", audioEl.currentTime);
    currentTimeEl.textContent = formatTime(audioEl.currentTime);
    updateSliderCSS(audioEl.currentTime, audioEl.duration);
  }); // close timeupdate

  audioEl.addEventListener("error", () => {
    isLoading = false;
    updateLoadingUI();
  }); // close error

  // sets the current time element text and updates slider styles when user interacts with the slider
  progressEl.addEventListener("input", function () {
    currentTimeEl.textContent = formatTime(progressEl.value);
    updateSliderCSS(progressEl.value, audioEl.duration);
  }); // close input

  // sets the audio current time when the slider is changed
  progressEl.addEventListener("change", function () {
    audioEl.currentTime = progressEl.value;
  }); // close change

  // MARK: EVENTS: Loop Grid
  meditationLoopItems.forEach((item) => {
    const btn = item.querySelector("[data-meditationloopbtn]");
    if (btn) {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        const id = Number(item.dataset.meditationId);
        setActiveMeditation(id);
      }); // close btn click event
    } // close IF btn
  }); // close forEach meditationLoopItems

  // MARK: EVENTS: Window
  window.addEventListener("scroll", toggleMiniPlayerVisibility);
  window.addEventListener("resize", toggleMiniPlayerVisibility);
  window.addEventListener("resize", () => {
    // Only recalculate if the popover is open
    if (playlist.matches(":popover-open")) {
      measurePopover();
    }
  });

  function fireActiveParamChange() {
    const url = new URL(window.location.href);
    const activeId = url.searchParams.get("active-meditation");
    window.dispatchEvent(
      new CustomEvent("activeparamchange", { detail: { activeId } })
    );
  }

  // Patch pushState and replaceState
  ["pushState", "replaceState"].forEach(function (method) {
    const original = history[method];
    history[method] = function () {
      const result = original.apply(this, arguments);
      fireActiveParamChange();
      return result;
    };
  });

  // Listen for either popstate or custom event
  window.addEventListener("popstate", fireActiveParamChange);
  window.addEventListener("activeparamchange", (e) => {
    if (e.detail.activeId) {
      setActiveMeditation(e.detail.activeId, false, true); // Or your player logic
      updateGlobalObject(list, activeMeditationID);
    }
  });

  // MARK: FUNCTIONS
  function getMeditationByID(id) {
    return list.find((med) => Number(med.id) === Number(id)) || null;
  } // close getMeditationByID

  function getCategoryByID(id) {
    if (Number(id) === 0) return null;
    return categoriesList.find((cat) => Number(cat.id) === Number(id)) || null;
  } // close getCategoryByID

  function setActiveMeditation(
    id,
    shouldUpdateURLMeditationParams = true,
    shouldPlayAudio = true
  ) {
    id = Number(id);
    if (!isFirstLoad && activeMeditationID === id) {
      // Don't re-initialize if it's the same meditation and not first load
      return;
    }
    isFirstLoad = false;
    activeMeditationID = id;
    activeMeditation = getMeditationByID(activeMeditationID); // gets the meditation object
    updateGlobalObject(list, activeMeditationID); // updates is_active flags on windows global meditations list

    loadMeditation(activeMeditation); // updates the player UI
    // updateURLParameter(activeMeditationID); // updates the URL with the active meditation ID
    updateActiveMeditationLoopItem(); // updates the active meditation loop item
    updateActivePlaylistItems(); // updates the active playlist items
    updateMiniPlayerImg(); // updates the mini player

    if (shouldUpdateURLMeditationParams) {
      updateURLParameter("active-meditation", activeMeditationID);
    } // close IF shouldUpdateURLMeditationParams
    if (shouldPlayAudio) {
      isLoading = true; // set loading state
      updateLoadingUI();
      togglePlayPause(); // toggles play/pause state
    } else {
      isLoading = false; // set loading state to false if not playing audio
      updateLoadingUI(); // update loading UI
    } // close IF shouldPlayAudio
    //     console.log("isLoading", isLoading);
  } // close setActiveMeditation

  // update the window global meditations is_active property
  function updateGlobalObject(obj, id) {
    obj.forEach((item) => {
      if (Number(id) === 0 || Number(id) !== Number(item.id)) {
        item.is_active = false;
      } else if (Number(item.id) === Number(id)) {
        item.is_active = true;
      } // close IF meditation id
    }); // close forEach
  } // close updateGlobalObject

  function updateURLParameter(paramName, paramValue) {
    const url = new URL(window.location);
    url.searchParams.set(paramName, paramValue);
    window.history.replaceState({}, "", url);
  } // close updateURLParameter

  // MARK: Functions -> PLAYLIST
  function createPlaylistItem(item, template) {
    const clone = template.content.cloneNode(true);
    if (!clone) {
      console.error("failed to find playlist item template");
      return;
    }
    const li = clone.querySelector("li.playlist-item");
    const btn = clone.querySelector("[data-btnitem]");
    const icon = clone.querySelector(".item-icon i");
    const titleEl = clone.querySelector("[data-itemtitle]");
    const termsList = clone.querySelector(".playlist-item-terms-list");
    const durationEl = clone.querySelector("[data-itemduration]");

    li.dataset.meditationid = item.id;
    li.dataset.meditationaudiourl = item.audio;

    btn.setAttribute("aria-label", "Play " + item.title);
    titleEl.textContent = item.title;
    durationEl.textContent = "…"; // placeholder while loading

    if (item.categories) {
      addTermsToList(item.categories, termsList, {
        classList: ["playlist-item-term", "meditation-tag"],
        attrPrefix: "medcat",
        preventLink: true,
      });
    } // close IF item categories

    if (item.tags) {
      addTermsToList(item.tags, termsList, {
        classList: ["playlist-item-term", "meditation-tag"],
        attrPrefix: "medtag",
        preventLink: true,
      });
    } // close IF item tags

    if (item.is_active) {
      icon.classList.remove("fa-play");
      icon.classList.add("fa-waveform");
      btn.setAttribute("aria-current", "true");
    } else if (!item.is_active) {
      icon.classList.remove("fa-waveform");
      icon.classList.add("fa-play");
      btn.setAttribute("aria-current", "false");
    } // close IF item is active

    const duration = getDurationString(item.audio);
    durationEl.textContent = duration || "..."; // Set initial duration or placeholder

    btn.addEventListener("click", () => {
      // // Load new meditation and start playing
      setActiveMeditation(item.id);
      togglePlaylistVisibility();
    }); // close btn click event

    return clone;
  } // close createPlaylistItem

  function populatePlaylist(items) {
    const template = templatePlaylistItems;

    if (!template || !playlistEl) {
      if (!template) {
        console.log("playlist template not found");
      } else {
        console.error("playlist UL not found");
      }
      return;
    } // close IF template not found

    playlistEl.innerHTML = "";

    items.forEach((item) => {
      const clone = createPlaylistItem(item, template);
      playlistEl.appendChild(clone);
    }); // close forEach
  } // close populatePlaylist

  function updateActivePlaylistItems() {
    document.querySelectorAll(".playlist-item").forEach((item) => {
      const btn = item.querySelector("[data-btnitem]");
      const icon = btn ? btn.querySelector(".item-icon i") : null;
      const isActive =
        Number(item.dataset.meditationid) === Number(activeMeditationID);
      // item.setAttribute("aria-current", isActive ? "true" : "false");
      if (btn) btn.setAttribute("aria-current", isActive ? "true" : "false");
      if (icon) {
        icon.classList.toggle("fa-waveform", isActive);
        icon.classList.toggle("fa-play", !isActive);
      } // close IF icon
    }); // close forEach
  } // close updateActivePlaylistItems

  function togglePlaylistVisibility() {
    if (playlist.matches(":popover-open")) {
      playlist.hidePopover();
      btnTogglePlaylist.setAttribute("aria-expanded", "false");
    } else {
      playlist.showPopover(); // or showPopover({modal: true}) if you want a modal/backdrop
      btnTogglePlaylist.setAttribute("aria-expanded", "true");
    }
  } // close togglePlaylistVisibility

  // MARK: Functions -> PLAYLIST FILTER
  function createPlaylistFilterItem(item, taxonomy) {
    const clone = templatePlaylistFilterItems.content.cloneNode(true);
    if (clone) {
      const checkbox = clone.querySelector("input[type=checkbox");
      const label = clone.querySelector("label");

      label.textContent = item.name;
      label.setAttribute("for", `${taxonomy}-${item.id}`);

      checkbox.setAttribute(`name`, item.slug);
      checkbox.setAttribute(`value`, item.id);
      checkbox.setAttribute(`id`, `${taxonomy}-${item.id}`);
      checkbox.setAttribute(`data-filterterm`, taxonomy);
      checkbox.classList.add(
        `playlist-filter-item-${taxonomy}`,
        `playlist-filter-item-${item.slug}`,
        `playlist-filter-item-${item.id}`
      );

      return clone;
    }
  } // close createPlaylistFilterItem

  function populatePlaylistFilterList() {
    const tagsMap = new Map();
    const categoriesMap = new Map();
    let categoriesWrapper = "";
    let tagsWrapper = "";

    list.forEach((med) => {
      med.categories.forEach((cat) => {
        categoriesMap.set(cat.id, cat);
      });

      med.tags.forEach((tag) => {
        tagsMap.set(tag.id, tag);
      });
    });

    playlistFiltersWrappers.forEach((wrapper) => {
      wrapper.innerHTML = "";
      if (wrapper.dataset.filtertype === "categories") {
        categoriesWrapper = wrapper;
      } else if (wrapper.dataset.filtertype === "tags") {
        tagsWrapper = wrapper;
      }
    });

    if (categoriesWrapper) {
      categoriesMap.forEach((cat) => {
        const categoriesInSet = createPlaylistFilterItem(cat, "categories");
        categoriesWrapper.appendChild(categoriesInSet);
      }); // close categoriesMap.forEach
    } // close if categoriesWrapper

    if (tagsWrapper) {
      tagsMap.forEach((tag) => {
        const tagInSet = createPlaylistFilterItem(tag, "tags");
        tagsWrapper.appendChild(tagInSet);
      }); // close tagsMap.forEach
    } // close if tagsWrapper

    updateResetButtonState();
  } // close populatePlaylistFilterList

  function filterPlaylistItems(selectedCategoryIDs, selectedTagIDs) {
    playlistEl.querySelectorAll("li.playlist-item").forEach((li) => {
      const medID = li.dataset.meditationid;
      const meditation = getMeditationByID(medID);

      // Categories: match if none selected or at least one matches
      const matchesCategory =
        selectedCategoryIDs.length === 0 ||
        meditation.categories.some((cat) =>
          selectedCategoryIDs.includes(Number(cat.id))
        );

      // Tags: match if none selected or at least one matches
      const matchesTag =
        selectedTagIDs.length === 0 ||
        meditation.tags.some((tag) => selectedTagIDs.includes(Number(tag.id)));

      if (matchesCategory && matchesTag) {
        li.classList.remove("hidden");
      } else {
        li.classList.add("hidden");
      }
    }); // close forEach
  } // close filterPlaylistItems

  function getSelectedPlaylistFilterIDs() {
    // Get all checked category IDs
    const selectedCategoryIDs = Array.from(
      playlistFiltersForm.querySelectorAll(
        'input[data-filterterm="categories"]:checked'
      )
    ).map((cb) => Number(cb.value));

    // Get all checked tag IDs
    const selectedTagIDs = Array.from(
      playlistFiltersForm.querySelectorAll(
        'input[data-filterterm="tags"]:checked'
      )
    ).map((cb) => Number(cb.value));

    return { selectedCategoryIDs, selectedTagIDs };
  }

  function updateResetButtonState() {
    const anyChecked =
      playlistFiltersForm.querySelector(
        ".playlist-filter-item-input:checked"
      ) !== null;
    btnPlaylistFiltersReset.disabled = !anyChecked;
  } // close updateResetButtonState

  // MARK: Functions > AUDIO ELEMENT
  function loadMeditation(meditation) {
    if (!meditation) {
      console.error("error in loadMeditation");
      return;
    } // close IF
    setAudioSource(meditation.audio);
    updatePlayerUI(meditation);
    updateProgressBar();
  } // close loadMeditation

  function setAudioSource(src) {
    audioEl.src = src;
    audioEl.load(); // Load the new audio source
  } // close setAudioSource

  // MARK: Functions > PLAYER UI
  function updatePlayerUI(meditation) {
    if (!meditation) {
      console.error("Error: no meditation found");
      alert("Error: No meditation found");
      return;
    } // close IF !meditation

    activeAudioImg.onerror = () => {
      console.warn("Failed to load image, using fallback");
      activeAudioImg.src =
        "https://desert-zenmeditations.com/wp-content/uploads/hero-image-300x199.webp";
    };

    if (meditation.image) {
      activeAudioImg.src = meditation.image;
    } // close if meditation image
    if (meditation.title) {
      activeAudioTitle.textContent = meditation.title;
    } // close if meditation title

    activeAudioTerms.innerHTML = "";

    if (meditation.categories) {
      // add categories
      addTermsToList(meditation.categories, activeAudioTerms, {
        classList: ["active-audio-term", "meditation-tag"],
        attrPrefix: "medcat",
        preventLink: false,
      });
    } // close if meditation categories

    if (meditation.tags) {
      // add tags
      addTermsToList(meditation.tags, activeAudioTerms, {
        classList: ["active-audio-term", "meditation-tag"],
        attrPrefix: "medtag",
        preventLink: false,
      });
    } // close IF item tags

    const durationEl = audioWrapper.querySelector("#total-time");
    durationEl.textContent = "..."; // loading placeholder

    const duration = getDurationString(meditation.audio) || "...";

    durationEl.textContent = duration;
    durationEl.setAttribute("data-duration", duration);
  } // close updatePlayerUI

  function getDuration(url) {
    return new Promise((resolve, reject) => {
      const audio = new Audio();
      audio.src = url;
      audio.preload = "metadata";

      audio.addEventListener("loadedmetadata", () => {
        const minutes = Math.floor(audio.duration / 60);
        const seconds = String(Math.floor(audio.duration % 60)).padStart(
          2,
          "0"
        );
        resolve(minutes + ":" + seconds);
      }); // close loadedmetadata

      audio.onerror = () => reject("Failed to load duration");
    }); // close Promise
  } // close getDuration

  function getDurationString(url) {
    if (!list || !Array.isArray(list)) {
      return null; // data not available
    }

    const meditation = list.find((item) => item.audio === url);

    if (meditation && meditation.duration) {
      return meditation.duration; // duration is already formatted as "m:ss"
    }

    return null; // duration not found
  }

  function formatTime(seconds) {
    if (isNaN(seconds)) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60)
      .toString()
      .padStart(2, "0");
    return mins + ":" + secs;
  } // close formatTime

  function togglePlayPause() {
    if (!audioEl) {
      console.error("Audio element not found");
      return;
    } // close IF audioEl check

    if (audioEl.paused || audioEl.ended || audioEl.currentTime === 0) {
      audioEl.play();
      updatePlayPauseButton("pause");
    } else {
      audioEl.pause();
      updatePlayPauseButton("play");
    } // close ELSE audio paused
  } // close togglePlayPause

  function updatePlayPauseButton(state) {
    const icon = btnPlayPause.querySelector("i");
    const miniPlayerIcon = miniPlayerBtn.querySelector("i");

    btnPlayPause.setAttribute(
      "aria-label",
      state === "pause" ? "Pause" : "Play"
    );
    miniPlayerBtn.setAttribute(
      "aria-label",
      state === "pause" ? "Pause" : "Play"
    );

    icon.classList.remove("fa-play", "fa-pause", "fa-spinner", "fa-spin");
    miniPlayerIcon.classList.remove(
      "fa-play",
      "fa-pause",
      "fa-spinner",
      "fa-spin"
    );
    icon.classList.add(state === "pause" ? "fa-pause" : "fa-play");
    miniPlayerIcon.classList.add(state === "pause" ? "fa-pause" : "fa-play");
  } // close updatePlayPauseButton

  function updateLoadingUI() {
    const icon = btnPlayPause.querySelector("i");
    const miniPlayerIcon = miniPlayerBtn.querySelector("i");

    if (isLoading) {
      btnPlayPause.setAttribute("aria-label", "Loading audio");
      icon.classList.remove("fa-play", "fa-pause"); // or your spinner class
      icon.classList.add("fa-spinner", "fa-spin"); // or your spinner class
      miniPlayerIcon.classList.remove("fa-play", "fa-pause"); // or your spinner class
      miniPlayerIcon.classList.add("fa-spinner", "fa-spin"); // or your spinner class
      btnPlayPause.disabled = true;
    } else {
      btnPlayPause.disabled = false;
      // Restore play or pause icon depending on audio state
      updatePlayPauseButton(audioEl.paused ? "play" : "pause");
    } // close IF ELSE isLoading
  } // close updateLoadingUI

  function skipBackward() {
    if (!audioEl) return;
    audioEl.currentTime = Math.max(0, audioEl.currentTime - SKIP_INTERVAL);
    updateProgressBar(); // Ensures UI updates instantly
  } // close skipBackward

  function skipForward() {
    if (!audioEl) return;
    audioEl.currentTime = Math.min(
      audioEl.duration,
      audioEl.currentTime + SKIP_INTERVAL
    );
    updateProgressBar(); // Ensures UI updates instantly
  } // close skipForward

  function updateProgressBar() {
    if (!audioEl.duration) return;
    progressEl.value = audioEl.currentTime;
    progressEl.setAttribute("aria-valuenow", audioEl.currentTime);
    currentTimeEl.textContent = formatTime(audioEl.currentTime);
    updateSliderCSS(audioEl.currentTime, audioEl.duration);
  } // close updateProgressBar

  function updateSliderCSS(value, max) {
    const percent = max ? (value / max) * 100 : 0;
    progressEl.style.setProperty("--_val", `${percent}%`);
  } // close updateSliderCSS

  function updateActiveMeditationLoopItem() {
    meditationLoopItems.forEach((item) => {
      const meditationID = item.dataset.meditationId;
      const loopBtnWrapper = item.querySelector("[data-meditationloopbtn]");
      const btnText = loopBtnWrapper
        ? loopBtnWrapper.querySelector(".button-text")
        : null;
      item.classList.remove("active-loop-item");

      if (btnText) btnText.textContent = "Listen Now";
      if (Number(meditationID) === Number(activeMeditationID)) {
        item.classList.add("active-loop-item");
        if (btnText) btnText.textContent = "Now Playing";
      } // close IF meditationID
    }); // close forEach
  } // close updateActiveMeditationLoopItem

  // MARK: Functions -> MINI PLAYER
  function toggleMiniPlayerVisibility() {
    const rect = audioWrapper.getBoundingClientRect();
    // If the bottom is above the viewport or the top is below, it's out of view
    const isVisible = rect.bottom > 0 && rect.top < window.innerHeight;
    miniAudioPlayer.hidden = isVisible;
  } // close toggleMiniPlayerVisibility

  function updateMiniPlayerImg() {
    const miniPlayerImage = miniAudioPlayer.querySelector(".mini-audio-bg");
    const miniPlayerToggle =
      miniAudioPlayer.querySelector(".mini-audio-toggle");

    if (!miniPlayerImage || !miniPlayerToggle || !activeMeditation) return;

    miniPlayerImage.style.backgroundImage = activeMeditation.image
      ? `url(${activeMeditation.image})`
      : "";
  }

  function measurePopover() {
    const width = playlistEl.offsetWidth;
    playlistEl.style.setProperty("--_width", width + "px");
  }

  function addTermsToList(terms, listEl, options = {}) {
    if (!Array.isArray(terms) || !listEl) return;
    const { classList = [], attrPrefix = "", preventLink = false } = options;

    terms.forEach((term) => {
      const li = document.createElement("li");
      classList.forEach((cls) => li.classList.add(cls));
      if (attrPrefix && term.id)
        li.setAttribute(`data-${attrPrefix}id`, term.id);
      if (attrPrefix && term.link)
        li.setAttribute(`data-${attrPrefix}url`, term.link);

      const link = document.createElement("a");
      link.textContent = term?.name || "";
      link.href = term?.link || "#";
      if (preventLink)
        link.addEventListener("click", (e) => e.preventDefault());

      li.appendChild(link);
      listEl.appendChild(li);
    });
  }

  function init() {
    setActiveMeditation(activeMeditationID, false, false); // set active meditation first
    // updateGlobalObject(categoriesList, activeCategoryID); // set active category
    populatePlaylist(list);
    // populateFilterList();
    toggleMiniPlayerVisibility();
    populatePlaylistFilterList();
  } // close init
}); // close DOMContentLoaded
