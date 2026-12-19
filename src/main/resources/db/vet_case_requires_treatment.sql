-- SQL Server: sao luu/kiem tra ban sao luu truoc khi chay; chay truoc khi deploy BE moi.
-- Chon dung database EquineCareDB tren SSMS. Script co the chay lai.
SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRANSACTION;
    IF OBJECT_ID(N'dbo.Vet_Cases', N'U') IS NULL
        THROW 51000, N'Khong tim thay dbo.Vet_Cases. Kiem tra database dang chon.', 1;

    IF COL_LENGTH(N'dbo.Vet_Cases', N'requires_treatment') IS NULL
        ALTER TABLE dbo.Vet_Cases ADD requires_treatment BIT NULL;

    -- Du lieu cu khong luu ket luan rieng. Chi danh dau ca da kham, dang theo doi va khoa tap.
    -- Khong suy doan tu chuoi chan doan, khong sua ca lich su da dong.
    EXEC sys.sp_executesql N'
        UPDATE c SET requires_treatment = 1
        FROM dbo.Vet_Cases c
        JOIN dbo.Horses h ON h.horse_id = c.horse_id
        WHERE c.requires_treatment IS NULL
          AND c.status = ''MONITORING''
          AND c.assigned_vet_id IS NOT NULL
          AND h.is_locked = 1;
    ';
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;

-- Cot moi chua ton tai luc bien dich batch nen phai doc qua SQL dong.
EXEC sys.sp_executesql N'
    SELECT case_id, case_code, status, requires_treatment
    FROM dbo.Vet_Cases
    WHERE requires_treatment = 1
    ORDER BY case_id DESC;
';
