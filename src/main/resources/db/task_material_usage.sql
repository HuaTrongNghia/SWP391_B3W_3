-- SQL Server: select the database used by the deployed backend before running.
-- Restores the table from the original HorseTrack schema. Does not backfill history.
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;

IF OBJECT_ID(N'dbo.Daily_Tasks', N'U') IS NULL
    THROW 51001, N'Không tìm thấy dbo.Daily_Tasks. Hãy kiểm tra đúng database và schema của BE.', 1;
IF OBJECT_ID(N'dbo.Inventory_Items', N'U') IS NULL
    THROW 51002, N'Không tìm thấy dbo.Inventory_Items. Hãy kiểm tra đúng database và schema của BE.', 1;

BEGIN TRY
    BEGIN TRANSACTION;
    IF OBJECT_ID(N'dbo.Task_Material_Usage', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.Task_Material_Usage (
            task_id INT NOT NULL,
            item_id INT NOT NULL,
            quantity_used DECIMAL(8, 2) NOT NULL,
            unit_price_at_use DECIMAL(12, 2) NOT NULL,
            total_cost AS (quantity_used * unit_price_at_use),
            CONSTRAINT PK_Task_Material_Usage PRIMARY KEY (task_id, item_id),
            CONSTRAINT FK_Task_Material_Usage_Task FOREIGN KEY (task_id)
                REFERENCES dbo.Daily_Tasks(task_id) ON DELETE CASCADE,
            CONSTRAINT FK_Task_Material_Usage_Item FOREIGN KEY (item_id)
                REFERENCES dbo.Inventory_Items(item_id)
        );
    END;
    COMMIT TRANSACTION;
    SELECT DB_NAME() AS database_name, s.name AS schema_name, t.name AS table_name
    FROM sys.tables t JOIN sys.schemas s ON s.schema_id = t.schema_id
    WHERE t.object_id = OBJECT_ID(N'dbo.Task_Material_Usage', N'U');
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
