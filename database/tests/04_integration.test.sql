-- Issue #4. Run after tests 02 and 03, on an isolated fixture database only.
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
DROP PROCEDURE IF EXISTS cv04_verify;
DELIMITER $$
CREATE PROCEDURE cv04_verify()
BEGIN
    DECLARE unique_keys, foreign_keys, search_cases, payment_groups INT;

    IF @@foreign_key_checks <> 1 OR (SELECT COUNT(*) FROM information_schema.columns
        WHERE table_schema=DATABASE() AND table_name IN
              ('admins','users','customers','orders','customer_activities')
          AND column_name='id' AND column_key='PRI' AND extra LIKE '%auto_increment%') <> 5
    THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Expected foreign keys enabled and five auto-increment IDs';
    END IF;

    -- Check whole keys in column order, independent of index and constraint names.
    SELECT COUNT(DISTINCT signature) INTO unique_keys FROM (
        SELECT CONCAT(table_name, IF(index_name='PRIMARY', ':PK:', ':U:'),
                      GROUP_CONCAT(column_name ORDER BY seq_in_index)) AS signature
        FROM information_schema.statistics
        WHERE table_schema=DATABASE() AND non_unique=0
        GROUP BY table_name,index_name HAVING COUNT(sub_part)=0
    ) indexes_found WHERE signature IN (
        'admins:PK:id','users:PK:id','customers:PK:id','orders:PK:id','customer_activities:PK:id',
        'admins:U:login_id','users:U:email','customers:U:user_id,code','customers:U:user_id,email',
        'customers:U:user_id,phone','customers:U:user_id,id','orders:U:user_id,order_code'
    );
    IF unique_keys <> 12 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Expected five primary and seven unique keys';
    END IF;

    SELECT COUNT(DISTINCT signature) INTO foreign_keys FROM (
        SELECT CONCAT(table_name, ':', GROUP_CONCAT(column_name ORDER BY ordinal_position),
                      '>', referenced_table_name, ':',
                      GROUP_CONCAT(referenced_column_name ORDER BY ordinal_position)) AS signature
        FROM information_schema.key_column_usage
        WHERE table_schema=DATABASE() AND referenced_table_schema=DATABASE()
        GROUP BY table_name,constraint_name,referenced_table_name
    ) fk WHERE signature IN (
        'customers:user_id>users:id','orders:user_id>users:id','customer_activities:user_id>users:id',
        'orders:user_id,customer_id>customers:user_id,id',
        'customer_activities:user_id,customer_id>customers:user_id,id'
    );
    IF foreign_keys <> 5 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Missing user or composite customer FK';
    END IF;

    IF (SELECT COUNT(*) FROM admins) <> 1
       OR NOT EXISTS (SELECT 1 FROM admins WHERE login_id='admin001' AND id=1 AND actived_flag=1)
       OR (SELECT COUNT(*) FROM users) <> 4
       OR (SELECT COUNT(*) FROM users WHERE (id,email,status) IN (
          (1,'user01@example.test',1),(2,'user02@example.test',1),
          (3,'user03.pending@example.test',0),(4,'user04.locked@example.test',2))) <> 4
       OR EXISTS (SELECT 1 FROM users WHERE email='missing@example.test') THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Unexpected demo account or status';
    END IF;

    -- Test 03 covers orphaned children, payment rules and No11. Also catch
    -- reassignment to another valid owner/customer pair in the integrated seed.
    IF (SELECT COUNT(*) FROM customers) <> 48 OR (SELECT COUNT(*) FROM orders) <> 96
       OR (SELECT COUNT(*) FROM customer_activities) <> 48
       OR EXISTS (SELECT 1 FROM customers c LEFT JOIN users u ON u.id=c.user_id
                  WHERE u.id IS NULL OR c.id NOT BETWEEN 1 AND 48 OR c.user_id<>IF(c.id<=24,1,2)
                     OR COALESCE(c.email,c.phone,c.facebook_url) IS NULL)
       OR EXISTS (SELECT 1 FROM orders o LEFT JOIN customers c ON c.user_id=o.user_id AND c.id=o.customer_id
                  WHERE c.id IS NULL OR o.id NOT BETWEEN 1 AND 96 OR c.id<>1+2*FLOOR((o.id-1)/4)
                     OR o.order_code<>CONCAT('DH',LPAD(1+MOD(o.id-1,48),6,'0')))
       OR EXISTS (SELECT 1 FROM customer_activities a
                  LEFT JOIN customers c ON c.user_id=a.user_id AND c.id=a.customer_id
                  WHERE c.id IS NULL OR a.id NOT BETWEEN 1 AND 48 OR a.user_id<>IF(a.id<=24,1,2))
    THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Unexpected fixture count, contact, owner or order mapping';
    END IF;

    -- A valid FK alone cannot detect a history moved to another customer of the same user.
    IF (SELECT COUNT(*) FROM (
        SELECT user_id FROM customer_activities GROUP BY user_id
        HAVING GROUP_CONCAT(customer_id ORDER BY id) = CASE user_id
            WHEN 1 THEN '1,1,2,3,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,19,20,21,23,24'
            WHEN 2 THEN '25,25,26,27,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,43,44,45,47,48'
        END
    ) histories) <> 2 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Unexpected activity to customer mapping';
    END IF;

    IF EXISTS (SELECT 1 FROM customers WHERE (user_id,id) IN ((1,25),(2,1)))
       OR EXISTS (SELECT 1 FROM orders WHERE (user_id,id) IN ((1,49),(2,1))) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Cross-owner lookup returned a row';
    END IF;

    -- No6: aggregate before joining, retain leads, exclude cancelled orders.
    WITH metrics AS (
        SELECT user_id,customer_id,COUNT(*) AS n,SUM(total_amount) AS revenue
        FROM orders WHERE payment_status<>4 GROUP BY user_id,customer_id
    ), scenarios AS (
        SELECT '' AS keyword, 0 AS scenario
        UNION ALL SELECT 'KH00001',1
        UNION ALL SELECT 'customer001@example.test',2
        UNION ALL SELECT '0900000001',3
        UNION ALL SELECT 'Đặng',4
        UNION ALL SELECT 'KH00002',5
        UNION ALL SELECT 'KH-KHONG-CO-04',6
    ), results AS (
        SELECT u.id AS uid,s.scenario,COALESCE(GROUP_CONCAT(c.id ORDER BY c.id DESC),'') AS ids,
               SUM(CASE WHEN c.id IS NULL THEN 0
                        WHEN c.customer_type=1 AND m.n IS NULL THEN 0
                        WHEN c.customer_type=2 AND m.n=3 AND m.revenue=780000 THEN 0
                        ELSE 1 END) AS errors
        FROM users u CROSS JOIN scenarios s
        LEFT JOIN customers c ON c.user_id=u.id AND (
            c.code LIKE CONCAT('%',s.keyword,'%') OR c.name LIKE CONCAT('%',s.keyword,'%')
            OR c.email LIKE CONCAT('%',s.keyword,'%') OR c.phone LIKE CONCAT('%',s.keyword,'%'))
        LEFT JOIN metrics m ON m.user_id=c.user_id AND m.customer_id=c.id
        WHERE u.id IN (1,2) GROUP BY u.id,s.scenario
    )
    SELECT COUNT(*) INTO search_cases FROM results WHERE errors=0 AND ids=CASE scenario
        WHEN 0 THEN IF(uid=1,'24,23,22,21,20,19,18,17,16,15,14,13,12,11,10,9,8,7,6,5,4,3,2,1',
                             '48,47,46,45,44,43,42,41,40,39,38,37,36,35,34,33,32,31,30,29,28,27,26,25')
        WHEN 4 THEN IF(uid=1,'3','27')
        WHEN 5 THEN IF(uid=1,'2','26')
        WHEN 6 THEN ''
        ELSE IF(uid=1,'1','25') END;
    IF search_cases <> 14 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='No6 search, ownership, sort or customer totals mismatch';
    END IF;

    SELECT COUNT(*) INTO payment_groups FROM (
        SELECT user_id,payment_status FROM orders GROUP BY user_id,payment_status
        HAVING COUNT(*)=12 AND SUM(total_amount)=CASE payment_status
            WHEN 1 THEN 3600000 WHEN 2 THEN 2880000 WHEN 3 THEN 2880000 WHEN 4 THEN 1200000 END
           AND SUM(paid_amount)=CASE payment_status WHEN 2 THEN 1080000 WHEN 3 THEN 2880000 ELSE 0 END
    ) amounts;
    IF payment_groups <> 8 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Unexpected counts or amounts by owner and payment status';
    END IF;

    SELECT u.id,u.status,COALESCE(c.n,0) AS customers,COALESCE(o.n,0) AS orders,
           COALESCE(a.n,0) AS activities
    FROM users u
    LEFT JOIN (SELECT user_id,COUNT(*) AS n FROM customers GROUP BY user_id) c ON c.user_id=u.id
    LEFT JOIN (SELECT user_id,COUNT(*) AS n FROM orders GROUP BY user_id) o ON o.user_id=u.id
    LEFT JOIN (SELECT user_id,COUNT(*) AS n FROM customer_activities GROUP BY user_id) a ON a.user_id=u.id
    ORDER BY u.id;
    SELECT user_id,payment_status,COUNT(*) AS n,SUM(total_amount) AS gross,
           SUM(IF(payment_status=4,0,total_amount)) AS revenue,SUM(paid_amount) AS paid,
           SUM(IF(payment_status=4,0,total_amount-paid_amount)) AS outstanding
    FROM orders GROUP BY user_id,payment_status ORDER BY user_id,payment_status;
    SELECT 'PASS' AS cv04,unique_keys,foreign_keys,search_cases AS no6_cases,payment_groups;
END$$
DELIMITER ;
CALL cv04_verify();
DROP PROCEDURE cv04_verify;
