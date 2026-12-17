package com.horsetrack.equinecare.modules.auth.service;

import com.horsetrack.equinecare.common.exception.FieldValidationException;
import com.horsetrack.equinecare.common.exception.GlobalExceptionHandler;
import com.horsetrack.equinecare.modules.auth.controller.AuthController;
import com.horsetrack.equinecare.modules.auth.dto.OwnerRegisterRequestDTO;
import com.horsetrack.equinecare.modules.auth.dto.StaffCreateRequestDTO;
import com.horsetrack.equinecare.modules.auth.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.Map;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.any;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.http.MediaType;

class AccountValidationBatchTest {
    @ParameterizedTest
    @ValueSource(strings = {"staff/create", "register-owner"})
    void returnsFormatErrorsAndDuplicateErrorsTogether(String endpoint) throws Exception {
        var auth = mock(AuthService.class);
        doThrow(new FieldValidationException(Map.of("username", "Tên đăng nhập đã tồn tại.",
                "phone", "Số điện thoại đã được sử dụng.")))
                .when(auth).validateAccountIdentity("employee", "employee@example.com", "0912345678");
        var mvc = MockMvcBuilders.standaloneSetup(new AuthController(auth, null, null, mock(StaffAccountService.class)))
                .setControllerAdvice(new GlobalExceptionHandler()).build();
        mvc.perform(post("/api/v1/auth/" + endpoint).contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"employee\",\"password\":\"a\",\"email\":\"employee@example.com\",\"phone\":\"0912345678\",\"fullName\":\"Employee\",\"roleName\":\"Trainer\"}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.data.username").exists())
                .andExpect(jsonPath("$.data.phone").exists()).andExpect(jsonPath("$.data.password").exists());
        verify(auth, never()).createStaff(any());
        verify(auth, never()).registerOwner(any());
        verify(auth, never()).requestOwnerRegistrationOtp(any());
    }
    @ParameterizedTest
    @ValueSource(strings = {"staff", "owner-otp", "owner-register"})
    void reportsAllDuplicateFieldsBeforeSendingOrCreating(String action) {
        var users = mock(UserRepository.class);
        when(users.existsByUsername("employee")).thenReturn(true);
        when(users.existsByEmail("employee@example.com")).thenReturn(true);
        when(users.existsByPhone("0912345678")).thenReturn(true);
        var service = new AuthServiceImpl(users, null,
                null, null, null, null, null, null, null, null, null, null, null, null, null, null);
        assertThatThrownBy(() -> {
            if ("staff".equals(action)) service.createStaff(StaffCreateRequestDTO.builder()
                    .username("employee").email("Employee@example.com").phone("+84912345678").build());
            else {
                var request = OwnerRegisterRequestDTO.builder().username("employee")
                        .email("Employee@example.com").phone("+84912345678").build();
                if ("owner-otp".equals(action)) service.requestOwnerRegistrationOtp(request);
                else service.registerOwner(request);
            }
        }).isInstanceOfSatisfying(FieldValidationException.class, ex ->
                assertThat(ex.getErrors()).containsKeys("username", "email", "phone"));
        verify(users, never()).save(any());
    }

    @Test
    void staffEndpointPreservesFieldErrorsAndCombinedMessage() throws Exception {
        var auth = mock(AuthService.class);
        when(auth.createStaff(any())).thenThrow(new FieldValidationException(Map.of(
                "username", "Tên đăng nhập đã tồn tại.", "phone", "Số điện thoại đã được sử dụng.")));
        var mvc = MockMvcBuilders.standaloneSetup(new AuthController(auth, null, null, mock(StaffAccountService.class)))
                .setControllerAdvice(new GlobalExceptionHandler()).build();
        mvc.perform(post("/api/v1/auth/staff/create").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"employee\",\"password\":\"Password123\",\"email\":\"employee@example.com\",\"phone\":\"0912345678\",\"fullName\":\"Employee\",\"roleName\":\"Trainer\"}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.data.username").exists())
                .andExpect(jsonPath("$.data.phone").exists())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Số điện thoại")));
    }
}
