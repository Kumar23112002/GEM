package com.goeazymart.repository;

import com.goeazymart.model.Product;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ProductRepository extends JpaRepository<Product, Long> {
    List<Product> findByCategoryIgnoreCase(String category);

    @Query("SELECT p FROM Product p WHERE p.currency IS NULL OR TRIM(p.currency) = ''")
    List<Product> findUnassignedCurrencyProducts();

    @Query("SELECT p FROM Product p WHERE p.seller IS NULL OR TRIM(p.seller) = ''")
    List<Product> findUnassignedSellerProducts();
}

