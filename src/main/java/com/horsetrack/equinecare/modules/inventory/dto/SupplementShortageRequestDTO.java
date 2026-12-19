package com.horsetrack.equinecare.modules.inventory.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class SupplementShortageRequestDTO {
    @NotBlank(message = "Phải nhập nội dung báo thiếu thuốc")
    @Size(min = 5, max = 500, message = "Nội dung báo thiếu từ 5 đến 500 ký tự")
    private String note;
}
