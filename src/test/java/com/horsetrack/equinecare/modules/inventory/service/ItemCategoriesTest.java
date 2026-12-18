package com.horsetrack.equinecare.modules.inventory.service;

import com.horsetrack.equinecare.modules.inventory.entity.InventoryItem;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ItemCategoriesTest {

    @Test
    void unknownOrMissingCategoryIsNeitherMedicalNorFeed() {
        for (String category : new String[]{"Vật tư", "nhóm lạ", "", null}) {
            assertThat(ItemCategories.isMedical(category)).isFalse();
            assertThat(ItemCategories.isFeedCategory(category)).isFalse();
            assertThat(ItemCategories.isFeedItem(InventoryItem.builder().category(category).build())).isFalse();
        }
    }

    @Test
    void knownCategoriesAreRecognisedByCodeAndVietnameseLabel() {
        assertThat(ItemCategories.isMedical("Thuốc")).isTrue();
        assertThat(ItemCategories.isMedical("MEDICAL_SUPPLY")).isTrue();
        assertThat(ItemCategories.isFeedCategory("Thức ăn")).isTrue();
        assertThat(ItemCategories.isFeedCategory("SUPPLEMENT")).isTrue();
        assertThat(ItemCategories.isFeedCategory("Thuốc")).isFalse();
    }
}
