document.addEventListener("DOMContentLoaded", () => {
  // DOM Elements
  // filter elements
  const filterWrapper = document.querySelector("[data-filterwrapper]");
  const filterList = filterWrapper.querySelector("#meditation-cat-list");
  const filterBtnTemplate = document.querySelector(
    "template#template-btn-meditation-cat-filter"
  );
  const filterBtnMobileToggle = filterWrapper.querySelector(
    "#btn-meditation-cat-filter-mobile-toggle"
  );
  // Loop Grid
  const meditationLoopItems = document.querySelectorAll("[data-meditation-id]");

  // MARK: GLOBAL VARIABLES
  const list = window.DesertZenGlobal.MEDITATION_DATA;
  const categoriesList = window.DesertZenGlobal.MEDITATION_CATEGORIES;
  const siteURL = window.DesertZenGlobal.SITE_URL;

  const urlParams = new URLSearchParams(window.location.search);
  let activeCategoryID = urlParams.has("active-category")
    ? parseInt(urlParams.get("active-category"))
    : categoriesList.find((cat) => cat.is_active)?.id || 0;
  let activeCategory = getCategoryByID(activeCategoryID);

  init();

  // MARK: EVENTS: Filter
  filterBtnMobileToggle.addEventListener("click", () => {
    filterList.classList.toggle("expanded");
    filterList.setAttribute(
      "aria-controlledby",
      "btn-meditation-cat-filter-mobile-toggle"
    );
    filterBtnMobileToggle.setAttribute(
      "aria-expanded",
      filterList.classList.contains("expanded") ? "true" : "false"
    );
  });

  // MARK: FUNCTIONS
  // update the window global objects is_active property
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

  function getCategoryByID(id) {
    if (Number(id) === 0) return null;
    return categoriesList.find((cat) => Number(cat.id) === Number(id)) || null;
  } // close getCategoryByID

  // MARK: Functions -> FILTER
  function createFilterButton(cat) {
    const clone = filterBtnTemplate.content.cloneNode(true);
    const btn = clone.querySelector("button.btn-meditation-cat-filter");
    btn.textContent = cat.name;
    btn.setAttribute("data-meditationcatfilter", cat.slug);
    btn.setAttribute("data-meditationcatid", cat.id);
    cat.is_active ? btn.setAttribute("aria-pressed", "true") : null;

    // Add event listener to update the URL param
    btn.addEventListener("click", () => {
      updateFilterList(cat.id);
    });

    return clone;
  }

  function populateFilterList() {
    if (filterList) {
      const categoriesMap = new Map();
      filterList.innerHTML = "";
      filterList.setAttribute("data-baseurl", siteURL);

      if (filterBtnTemplate && categoriesList) {
        const allCatsBtn = createFilterButton({
          id: 0,
          name: "All",
          slug: "all",
          is_active: activeCategoryID === 0,
        }); // Add "All" button
        filterList.appendChild(allCatsBtn);

        list.forEach((med) => {
          med.categories.forEach((cat) => {
            categoriesMap.set(cat.id, cat);
          }); // close med.categories.forEach
        }); // close list.forEach

        categoriesMap.forEach((cat) => {
          const clone = createFilterButton(cat);

          filterList.appendChild(clone);
        }); // close categoriesList.forEach

        // categoriesList.forEach((cat) => {
        //   const clone = createFilterButton(cat);

        //   filterList.appendChild(clone);
        // }); // close categoriesList.forEach
      } // close if filterBtnTemplate && categoriesList
    } // close IF filterList
  } // close populateFilterList

  function updateFilterList(id) {
    activeCategoryID = Number(id);
    activeCategory = getCategoryByID(activeCategoryID);
    updateGlobalObject(categoriesList, activeCategoryID);
    updateURLParameter("active-category", activeCategoryID);
    toggleLoopItemVisibility();
    filterList
      .querySelectorAll("button.btn-meditation-cat-filter")
      .forEach((btn) => {
        btn.setAttribute("aria-pressed", "false");
        if (Number(btn.dataset.meditationcatid) === Number(activeCategoryID)) {
          btn.setAttribute("aria-pressed", "true");
        } // close IF meditation id
      }); // close forEach
  } // close updateFilterList

  function getFilteredMeditations() {
    if (activeCategoryID === 0) {
      return list;
    }
    return list.filter((med) =>
      med.categories.some((cat) => Number(cat.id) === activeCategoryID)
    ); // close filter
  } // close getFilteredMeditations

  function toggleLoopItemVisibility() {
    const filteredMeditations = getFilteredMeditations();
    meditationLoopItems.forEach((item) => {
      const meditationID = Number(item.dataset.meditationId);
      const isVisible = filteredMeditations.some(
        (med) => Number(med.id) === meditationID
      );
      isVisible
        ? item.parentElement.classList.remove("is-hidden")
        : item.parentElement.classList.add("is-hidden");
    }); // close forEach
  } // close toggleLoopItemVisibility

  function init() {
    updateGlobalObject(categoriesList, activeCategoryID); // set active category
    populateFilterList();
  } // close init
}); // close DOMContentLoaded
